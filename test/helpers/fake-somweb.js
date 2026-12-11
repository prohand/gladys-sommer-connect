// A SOMweb box in memory, served through an injected `fetch`: the tests never
// touch the network. It reproduces what the client relies on: the login form,
// the PHP session cookie, the webtoken, statusDoor.php and opendoor.php.

export const UDI = '0a1b2c3d4e5f';
export const USERNAME = 'gladys';
export const PASSWORD = 's3cret';

/**
 * @param {object} [options]
 * @param {{ id: number, name: string, open: boolean }[]} [options.doors]
 * @param {string} [options.udi]
 * @param {string[]} [options.hosts] host names the box answers on
 */
export function createFakeSomweb({
  doors = [
    { id: 1, name: 'Garage', open: false },
    { id: 2, name: 'Portail &amp; allée', open: true },
  ],
  udi = UDI,
  hosts = [`${UDI}.somweb.world`, '192.168.1.20'],
} = {}) {
  const state = {
    doors: doors.map((door) => ({ ...door })),
    sessions: new Set(),
    tokens: new Set(),
    requests: [],
    // Hosts that fail like an unplugged box (network error).
    down: new Set(),
    // When true, every session is forgotten (box rebooted, session expired).
    expireSessions() {
      this.sessions.clear();
      this.tokens.clear();
    },
    // Toggle commands complete immediately unless `moving` is set.
    door(id) {
      return this.doors.find((door) => door.id === id);
    },
  };
  let counter = 0;

  const page = (sessionToken) => `<!DOCTYPE html><html><head>
<meta name="UDI" content="${udi.toUpperCase()}" />
</head><body>
<a href="https://x/index.php?op=config">Settings</a>
${state.doors
  .map(
    (door) =>
      `<input type="submit" class="tab-door tab-door-active" name="tab-door${door.id}" id="tab-door${door.id}" value="${door.name}" />`,
  )
  .join('\n')}
<input id="webtoken" type="hidden" value="${sessionToken}" />
</body></html>`;

  const loginPage = `<!DOCTYPE html><html><head><meta name="UDI" content="${udi.toUpperCase()}" /></head>
<body><form method="post"><input name="login" /><input name="pass" type="password" /></form></body></html>`;

  const respond = (body, { status = 200, headers = {} } = {}) =>
    new Response(body, { status, headers: { 'content-type': 'text/html', ...headers } });

  async function fetch(input, init = {}) {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    const cookie = init.headers?.Cookie ?? '';
    const session = /PHPSESSID=(\w+)/.exec(cookie)?.[1];
    state.requests.push({ method, host: url.host, path: url.pathname, query: url.search });
    if (!hosts.includes(url.host) || state.down.has(url.host)) {
      throw new TypeError('fetch failed');
    }
    const loggedIn = session && state.sessions.has(session);

    if (url.pathname === '/index.php' && method === 'POST') {
      const form = new URLSearchParams(init.body);
      if (form.get('login') !== USERNAME || form.get('pass') !== PASSWORD) {
        return respond(loginPage);
      }
      counter += 1;
      const id = `sess${counter}`;
      state.sessions.add(id);
      // The real box redirects after login: the cookie comes with the 302.
      return respond('', {
        status: 302,
        headers: { location: '/index.php', 'set-cookie': `PHPSESSID=${id}; path=/; HttpOnly` },
      });
    }
    if (url.pathname === '/index.php' && method === 'GET') {
      if (!loggedIn) return respond(loginPage);
      const token = `tok${session}`;
      state.tokens.add(token);
      return respond(page(token));
    }
    if (url.pathname === '/isg/statusDoor.php') {
      if (!loggedIn) return respond(loginPage);
      const door = state.door(Number(url.searchParams.get('numdoor')));
      if (!door) return respond('ERROR');
      return respond(door.open ? 'FAIL' : 'OK');
    }
    if (url.pathname === '/isg/opendoor.php') {
      if (!loggedIn || !state.tokens.has(url.searchParams.get('webtoken'))) {
        return respond(loginPage);
      }
      const door = state.door(Number(url.searchParams.get('numdoor')));
      if (!door) return respond('ERROR');
      door.open = !door.open;
      return respond('OK');
    }
    return respond('Not found', { status: 404 });
  }

  return { fetch, state };
}

/** A manual clock for the refresh timer. */
export function createClock(start = 1_000_000) {
  let now = start;
  return {
    now: () => now,
    advance(ms) {
      now += ms;
    },
  };
}

export const CONFIG = {
  udi: UDI,
  local_url: '192.168.1.20',
  username: USERNAME,
  password: PASSWORD,
  poll_interval: 30,
  GLADYS_PREFER_LOCAL: true,
};

/**
 * The integration wired to the SDK's fake Gladys and to a fake SOMweb box,
 * connected, the refresh timer driven by hand (`hub.tick()`).
 * @param {object} [options]
 */
export async function startIntegration({
  config = CONFIG,
  box = createFakeSomweb(),
  clock = createClock(),
} = {}) {
  const { createFakeGladys } = await import('@gladysassistant/integration-sdk/testing');
  const { createApp } = await import('../../src/app.js');
  const gladys = createFakeGladys({ config });
  const app = createApp(gladys, { fetch: box.fetch, now: clock.now, timers: false });
  await gladys.connect();
  const devices = gladys.fake.discoveredDevices;
  return { gladys, hub: app.hub, box, clock, devices };
}
