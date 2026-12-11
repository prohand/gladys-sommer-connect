// -----------------------------------------------------------------------------
// SDK wiring: every handler is registered here, before connect(). index.js
// creates the real client; the tests pass the SDK's fake Gladys and a fake
// SOMweb (`fetch`), and drive the timer by hand (`timers: false`).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { SommerHub, TICK_MS } from './hub.js';
import { buildDiscoveredDevices, garageDoor } from './devices/index.js';
import { ACTIONS } from './actions.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS, WIDGET_KEY } from './widgets.js';
import { TEXTS } from './i18n.js';

const log = createLogger({ name: 'sommer-connect' });

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {object} [options]
 * @param {typeof fetch} [options.fetch]
 * @param {() => number} [options.now]
 * @param {boolean} [options.timers] false in the tests: call `hub.tick()` instead
 */
export function createApp(gladys, { fetch, now, timers = true } = {}) {
  const hub = new SommerHub(gladys, {
    fetch,
    now,
    // A door moved or the connection changed: open dashboards re-pull the
    // widget instead of waiting for its content TTL.
    onChange: () => gladys.requestWidgetRefresh(WIDGET_KEY),
  });

  let timer = null;
  const stopTimer = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  const startTimer = () => {
    stopTimer();
    if (!timers) return;
    timer = setInterval(() => {
      hub.tick().catch((err) => log.error('Door refresh failed', err));
    }, TICK_MS);
  };

  async function publishDevices(snapshot) {
    if (snapshot.connected) {
      await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, snapshot));
    }
  }

  async function reload(rawConfig) {
    hub.configure(normalizeConfig(rawConfig));
    const snapshot = await hub.connect();
    await publishDevices(snapshot);
    return snapshot;
  }

  // --- Discovery: log in again (doors may have been added in SOMweb) ---------
  gladys.onScanRequest(async () => {
    await publishDevices(await hub.connect());
  });

  // --- Commands from the Gladys controls ---------------------------------------
  gladys.onSetValue(async (device, feature, value) => {
    if (!feature.external_id.endsWith(`:${garageDoor.FEATURE_KEYS.STATE}`)) {
      throw new Error(`${feature.external_id} is read-only`);
    }
    const command = garageDoor.commandFromValue(value);
    if (command === 'stop') throw new Error(TEXTS.stopUnsupported.en);
    if (!command) throw new Error(`Unsupported value ${value}`);
    log.info(`Door command ${command} <- ${device.external_id}`);
    await hub.operate(device.external_id, command);
  });

  // A device just created in Gladys has no state yet: publish them now.
  gladys.onDeviceCreated(async () => {
    hub.resetPublications();
    await hub.refresh();
  });

  // --- Configuration screen ------------------------------------------------------
  gladys.onConfigUpdated(async (config) => {
    log.info('Configuration updated, logging in to SOMweb again');
    await reload(config);
  });

  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, (fields) => handler({ gladys, hub, fields }));
  }

  // --- Scenes and dashboard --------------------------------------------------------
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler({ gladys, hub, fields }));
  }
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get({ hub, ...request }));
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action({ hub, actionKey, params, settings }),
    );
  }

  // --- Connection lifecycle ------------------------------------------------------
  gladys.on('connected', async () => {
    try {
      hub.resetPublications();
      await reload(await gladys.getConfig());
      startTimer();
    } catch (err) {
      log.error('Post-connection initialization failed', err);
    }
  });
  gladys.on('disconnected', stopTimer);

  return { hub, stop: stopTimer };
}
