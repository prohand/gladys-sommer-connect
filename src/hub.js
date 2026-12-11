// -----------------------------------------------------------------------------
// The SOMweb box seen by Gladys: one session for all its doors.
//
//   - logs in through the preferred route (local address or cloud relay),
//     falls back to the other one, and reports the route in use per device
//     (transport badge, degraded when the fallback is used);
//   - reads the door states on its own timer (`tick`), faster for a while
//     after a command so the move shows up quickly;
//   - publishes the states, fires the scene triggers on transitions and
//     reports the connection status in the Configuration screen;
//   - runs the door commands (Gladys controls, scene actions, widget).
//
// Every SOMweb exchange goes through one queue: the box keeps one session and
// one webtoken, two interleaved logins would invalidate each other.
// -----------------------------------------------------------------------------

import { DEVICE_TRANSPORTS, createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig, isConfigured } from './config.js';
import { SomwebClient, SomwebError, DOOR_STATES, cloudUrl } from './somweb.js';
import { garageDoor, SCENE_TRIGGERS } from './devices/index.js';
import { TEXTS } from './i18n.js';

const log = createLogger({ name: 'sommer-connect' });

// How often the integration checks whether a read is due.
export const TICK_MS = 5000;
// After a command, read every 5 s for 90 s: a door takes 15 to 30 s to move.
export const FAST_POLL_MS = 5000;
export const FAST_POLL_WINDOW_MS = 90 * 1000;
// Re-send an unchanged state every 30 min, so it stays recently dated.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

export const DOOR_COMMANDS = Object.freeze(['open', 'close', 'toggle']);

/** A failure explained to the user: `text` is a multi-language object. */
export class HubError extends Error {
  constructor(code, text) {
    super(text.en);
    this.name = 'HubError';
    this.code = code;
    this.text = text;
  }
}

export class SommerHub {
  #gladys;
  #fetch;
  #now;
  #timeoutMs;
  #onChange;
  #config = normalizeConfig();
  #client = null;
  #transport = DEVICE_TRANSPORTS.UNREACHABLE;
  #degraded = null;
  #udi = null;
  /** @type {Map<string, { id: number, name: string, externalId: string, state: string, lastKnown: string | null }>} */
  #doors = new Map();
  #connected = null;
  #error = null;
  #lastRefresh = -Infinity;
  #fastUntil = -Infinity;
  #queue = Promise.resolve();
  #lastStatusKey = null;
  #lastTransportKey = null;
  #lastChangeKey = null;

  /**
   * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
   * @param {object} [options]
   * @param {typeof fetch} [options.fetch] injected in the tests
   * @param {() => number} [options.now]
   * @param {number} [options.timeoutMs]
   * @param {() => void} [options.onChange] called when a door or the connection changed
   */
  constructor(gladys, { fetch = globalThis.fetch, now = Date.now, timeoutMs, onChange } = {}) {
    this.#gladys = gladys;
    this.#fetch = fetch;
    this.#now = now;
    this.#timeoutMs = timeoutMs;
    this.#onChange = onChange ?? (() => {});
  }

  /** New configuration: the session and the known doors start over. */
  configure(config) {
    this.#config = config;
    this.#client = null;
    this.#transport = DEVICE_TRANSPORTS.UNREACHABLE;
    this.#degraded = null;
    this.#udi = null;
    this.#doors = new Map();
    this.#connected = null;
    this.#error = null;
    this.#lastRefresh = -Infinity;
    this.#fastUntil = -Infinity;
    this.#lastStatusKey = null;
    this.#lastTransportKey = null;
  }

  get configured() {
    return isConfigured(this.#config);
  }

  snapshot() {
    return {
      udi: this.#udi,
      connected: this.#connected === true,
      transport: this.#transport,
      degraded: this.#degraded,
      error: this.#error ? { code: this.#error.code, text: this.#error.text } : null,
      doors: [...this.#doors.values()].map(({ id, name, externalId, state }) => ({
        id,
        name,
        externalId,
        state,
      })),
    };
  }

  /** @param {string} externalId device external_id */
  findDoor(externalId) {
    const door = this.#doors.get(externalId);
    return door ? { id: door.id, name: door.name, externalId, state: door.state } : null;
  }

  /** Log in again, read every door. Never throws: the outcome is in the snapshot. */
  connect() {
    return this.#exclusive(async () => {
      this.#client = null;
      await this.#refreshNow();
      return this.snapshot();
    });
  }

  /** Read every door now. Never throws: the outcome is in the snapshot. */
  refresh() {
    return this.#exclusive(async () => {
      await this.#refreshNow();
      return this.snapshot();
    });
  }

  /** Called every TICK_MS: reads the doors when a read is due. */
  async tick() {
    if (!this.configured) return false;
    const now = this.#now();
    const interval = now < this.#fastUntil ? FAST_POLL_MS : this.#config.poll_interval * 1000;
    if (now - this.#lastRefresh < interval) return false;
    await this.refresh();
    return true;
  }

  /**
   * Live state of one door.
   * @param {string} externalId
   * @returns {Promise<'open' | 'closed' | 'unknown'>}
   */
  readDoor(externalId) {
    return this.#exclusive(async () => {
      const door = await this.#doorOrThrow(externalId);
      const state = await this.#withSession((client) => client.getDoorStatus(door.id));
      await this.#applyStates([[door, state]]);
      return state;
    });
  }

  /**
   * Open, close or toggle one door. SOMweb only knows "start the door": open
   * and close read the state first and do nothing when the door is already
   * there, like the SOMMER app.
   * @param {string} externalId
   * @param {'open' | 'close' | 'toggle' | 'stop'} command
   * @returns {Promise<{ sent: boolean, previousState: string }>}
   */
  operate(externalId, command) {
    return this.#exclusive(async () => {
      if (command === 'stop') throw new HubError('stop_unsupported', TEXTS.stopUnsupported);
      if (!DOOR_COMMANDS.includes(command)) {
        throw new HubError('bad_command', { en: `Unknown command "${command}"` });
      }
      const door = await this.#doorOrThrow(externalId);
      const current = await this.#withSession((client) => client.getDoorStatus(door.id));
      const target =
        command === 'open' ? DOOR_STATES.OPEN : command === 'close' ? DOOR_STATES.CLOSED : null;
      let result = { sent: false, previousState: current };
      if (!target || current !== target) {
        // Starting a door whose state is unknown could move it the wrong way.
        if (target && current === DOOR_STATES.UNKNOWN) {
          throw new HubError('unknown_state', TEXTS.unknownState);
        }
        // Retried only when the box clearly refused the session: after a
        // network error the command may have started the door, and a second
        // one would stop or reverse it.
        await this.#withSession((client) => client.toggleDoor(door.id), ['session']);
        result = { sent: true, previousState: current };
      }
      await this.#applyStates([[door, result.previousState]]);
      if (result.sent) {
        // Follow the move closely instead of waiting for the next regular read.
        this.#fastUntil = this.#now() + FAST_POLL_WINDOW_MS;
        this.#lastRefresh = this.#now();
      }
      return result;
    });
  }

  // --- Internals -------------------------------------------------------------

  #exclusive(task) {
    const run = this.#queue.then(task, task);
    this.#queue = run.catch(() => {});
    return run;
  }

  async #doorOrThrow(externalId) {
    if (this.#doors.size === 0 && this.configured && !this.#client) {
      await this.#login();
    }
    const door = this.#doors.get(externalId);
    if (!door) throw new HubError('unknown_door', TEXTS.unknownDoor);
    return door;
  }

  #routes() {
    const local = this.#config.local_url
      ? { transport: DEVICE_TRANSPORTS.LOCAL, baseUrl: this.#config.local_url }
      : null;
    const cloud = this.#config.udi
      ? { transport: DEVICE_TRANSPORTS.CLOUD, baseUrl: cloudUrl(this.#config.udi) }
      : null;
    const ordered = this.#config.GLADYS_PREFER_LOCAL ? [local, cloud] : [cloud, local];
    return ordered.filter(Boolean);
  }

  async #login() {
    this.#client = null;
    if (!this.configured) throw new HubError('not_configured', TEXTS.notConfigured);
    const routes = this.#routes();
    for (const [index, route] of routes.entries()) {
      const client = new SomwebClient({
        baseUrl: route.baseUrl,
        username: this.#config.username,
        password: this.#config.password,
        fetch: this.#fetch,
        timeoutMs: this.#timeoutMs,
      });
      try {
        const info = await client.authenticate();
        const udi = info.udi ?? this.#config.udi;
        if (!udi) throw new HubError('no_udi', TEXTS.noUdi);
        this.#client = client;
        this.#transport = route.transport;
        this.#degraded =
          index === 0
            ? null
            : route.transport === DEVICE_TRANSPORTS.CLOUD
              ? TEXTS.localFallback
              : TEXTS.cloudFallback;
        this.#setDoors(udi, info.doors);
        log.info(`Logged in to SOMweb through ${route.transport}: ${info.doors.length} door(s)`);
        return;
      } catch (err) {
        if (err instanceof HubError) throw err;
        if (err instanceof SomwebError && err.code === 'auth') {
          // Same credentials on both routes: do not hammer the box.
          throw new HubError('auth', TEXTS.authFailed);
        }
        log.warn(`SOMweb login through ${route.transport} failed: ${err.message}`);
      }
    }
    throw new HubError('unreachable', TEXTS.unreachable);
  }

  #setDoors(udi, doors) {
    if (udi !== this.#udi) this.#doors = new Map();
    this.#udi = udi;
    const next = new Map();
    for (const { id, name } of doors) {
      const externalId = garageDoor.doorIds(this.#gladys, udi, id).device;
      const existing = this.#doors.get(externalId);
      next.set(
        externalId,
        existing
          ? Object.assign(existing, { name })
          : { id, name, externalId, state: DOOR_STATES.UNKNOWN, lastKnown: null },
      );
    }
    this.#doors = next;
  }

  // Run `task` with a logged-in client; on an expired session or a network
  // error, log in again (possibly through the other route) and retry once.
  async #withSession(task, retryOn = ['session', 'network', 'http']) {
    if (!this.#client) await this.#login();
    try {
      return await task(this.#client);
    } catch (err) {
      if (!(err instanceof SomwebError) || !retryOn.includes(err.code)) throw err;
      log.debug(`SOMweb request failed (${err.code}), logging in again`);
      await this.#login();
      return task(this.#client);
    }
  }

  async #refreshNow() {
    this.#lastRefresh = this.#now();
    try {
      const results = await this.#withSession(async (client) => {
        const read = [];
        for (const door of this.#doors.values()) {
          read.push([door, await client.getDoorStatus(door.id)]);
        }
        return read;
      });
      await this.#markConnected();
      await this.#applyStates(results);
    } catch (err) {
      await this.#markFailed(err);
    }
    this.#notifyIfChanged();
  }

  async #applyStates(results) {
    const events = [];
    for (const [door, state] of results) {
      door.state = state;
      if (state === DOOR_STATES.UNKNOWN) continue;
      const previous = door.lastKnown;
      door.lastKnown = state;
      if (previous && previous !== state) {
        events.push({ device: door.externalId, state, door_name: door.name });
      }
    }
    const states = results.flatMap(([door, state]) =>
      garageDoor.doorStates(this.#gladys, this.#udi, door.id, state),
    );
    if (states.length > 0) {
      try {
        await this.#gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
      } catch (err) {
        log.warn(`Publishing the door states failed: ${err.message}`);
      }
    }
    for (const data of events) {
      await this.#fire(SCENE_TRIGGERS.DOOR_STATE_CHANGED, data);
    }
    this.#notifyIfChanged();
  }

  async #markConnected() {
    const wasDown = this.#connected === false;
    this.#connected = true;
    this.#error = null;
    await this.#publishStatus();
    await this.#publishTransports();
    if (wasDown) {
      await this.#fire(SCENE_TRIGGERS.CONNECTION_CHANGED, { status: 'restored', message: '' });
    }
  }

  async #markFailed(err) {
    const error =
      err instanceof HubError
        ? err
        : err instanceof SomwebError && err.code === 'refused'
          ? new HubError('refused', { en: err.message })
          : new HubError('unreachable', TEXTS.unreachable);
    const wasUp = this.#connected === true;
    if (wasUp || this.#connected === null) log.warn(`SOMweb: ${error.message}`);
    this.#connected = false;
    this.#error = error;
    this.#client = null;
    this.#transport = DEVICE_TRANSPORTS.UNREACHABLE;
    this.#degraded = null;
    for (const door of this.#doors.values()) door.state = DOOR_STATES.UNKNOWN;
    await this.#publishStatus();
    await this.#publishTransports();
    if (wasUp) {
      await this.#fire(SCENE_TRIGGERS.CONNECTION_CHANGED, {
        status: 'lost',
        message: error.message,
      });
    }
  }

  async #publishStatus() {
    const key = this.#connected ? 'up' : `down:${this.#error?.code}`;
    if (key === this.#lastStatusKey) return;
    try {
      if (this.#connected) await this.#gladys.setConnectionStatus(true);
      else await this.#gladys.setConnectionStatus(false, this.#error?.text);
      this.#lastStatusKey = key;
    } catch (err) {
      log.warn(`Publishing the connection status failed: ${err.message}`);
    }
  }

  async #publishTransports() {
    const entries = [...this.#doors.values()].map((door) => ({
      external_id: door.externalId,
      transport: this.#transport,
      ...(this.#degraded ? { degraded: true, message: this.#degraded } : {}),
    }));
    if (entries.length === 0) return;
    const key = JSON.stringify(entries);
    if (key === this.#lastTransportKey) return;
    try {
      await this.#gladys.publishTransports(entries);
      this.#lastTransportKey = key;
    } catch (err) {
      log.warn(`Publishing the transports failed: ${err.message}`);
    }
  }

  async #fire(key, data) {
    try {
      await this.#gladys.publishSceneEvent(key, data);
    } catch (err) {
      log.warn(`Scene event ${key} refused: ${err.message}`);
    }
  }

  #notifyIfChanged() {
    const snapshot = this.snapshot();
    const key = JSON.stringify([
      snapshot.connected,
      snapshot.transport,
      snapshot.doors.map((door) => [door.externalId, door.name, door.state]),
    ]);
    if (key === this.#lastChangeKey) return;
    this.#lastChangeKey = key;
    try {
      this.#onChange(snapshot);
    } catch (err) {
      log.warn(`Change listener failed: ${err.message}`);
    }
  }

  /** Forget what was published, e.g. after a reconnection to Gladys. */
  resetPublications() {
    this.#lastStatusKey = null;
    this.#lastTransportKey = null;
  }
}
