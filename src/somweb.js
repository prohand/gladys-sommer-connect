// -----------------------------------------------------------------------------
// SOMweb client: the web interface of the SOMMER SOMweb box, the one the
// SOMMER app and the Home Assistant integration drive. Same protocol through
// the cloud relay (https://<udi>.somweb.world) and on the home network
// (http://<box address>): only the base URL changes.
//
//   POST /index.php                 login form -> page listing the doors + webtoken
//   GET  /isg/statusDoor.php        "OK" when the door is closed, "FAIL" when open
//   GET  /isg/opendoor.php          toggles a door (needs the webtoken)
//
// The box keeps a PHP session: its cookie is kept here and sent back.
// The password and the webtoken are never logged.
// -----------------------------------------------------------------------------

export const SOMWEB_CLOUD_URL_TEMPLATE = 'https://{udi}.somweb.world';

export const DOOR_STATES = Object.freeze({
  OPEN: 'open',
  CLOSED: 'closed',
  UNKNOWN: 'unknown',
});

/** Error with a `code`: 'network' | 'http' | 'auth' | 'session' | 'refused'. */
export class SomwebError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SomwebError';
    this.code = code;
  }
}

/** @param {string} udi a normalized (hexadecimal) UDI */
export function cloudUrl(udi) {
  return SOMWEB_CLOUD_URL_TEMPLATE.replace('{udi}', udi);
}

// The entities a door name typed in SOMweb can carry (French, German,
// Spanish letters included).
const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ...Object.fromEntries(
    [
      ['a', 'grave', 'à'],
      ['a', 'acute', 'á'],
      ['a', 'circ', 'â'],
      ['a', 'uml', 'ä'],
      ['c', 'cedil', 'ç'],
      ['e', 'grave', 'è'],
      ['e', 'acute', 'é'],
      ['e', 'circ', 'ê'],
      ['e', 'uml', 'ë'],
      ['i', 'acute', 'í'],
      ['i', 'circ', 'î'],
      ['i', 'uml', 'ï'],
      ['n', 'tilde', 'ñ'],
      ['o', 'acute', 'ó'],
      ['o', 'circ', 'ô'],
      ['o', 'uml', 'ö'],
      ['u', 'grave', 'ù'],
      ['u', 'acute', 'ú'],
      ['u', 'circ', 'û'],
      ['u', 'uml', 'ü'],
    ].flatMap(([letter, accent, char]) => [
      [`${letter}${accent}`, char],
      [`${letter.toUpperCase()}${accent}`, char.toUpperCase()],
    ]),
  ),
  szlig: 'ß',
};

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] === '#') {
      const code =
        entity[1] === 'x' || entity[1] === 'X'
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity] ?? match;
  });
}

const RE_DOORS =
  /<\s*input\s+type\s*=\s*"submit"\s+class\s*=\s*"tab-door[\s\w-]*"\s+name\s*=\s*"tab-door\d+"\s+id\s*=\s*"tab-door(\d+)"\s+value="([^"]+)"\s*\/?>/g;
const RE_WEBTOKEN = /<\s*input\s+id\s*=\s*"webtoken"[^>]*?value="(\w+)"/;
const RE_UDI = /<meta name="UDI" content="([0-9a-fA-F]+)"\s*\/?>/;
const RE_ADMIN = /<a href="[^"]*?index\.php\?op=config"/;

/**
 * Doors listed on the page shown after login (one tab per door).
 * @param {string} html
 * @returns {{ id: number, name: string }[]}
 */
export function parseDoors(html) {
  const doors = [];
  for (const match of String(html).matchAll(RE_DOORS)) {
    doors.push({ id: Number(match[1]), name: decodeEntities(match[2]).trim() });
  }
  return doors;
}

/** @param {string} html */
export function parseWebToken(html) {
  return String(html).match(RE_WEBTOKEN)?.[1] ?? null;
}

/** @param {string} html */
export function parseUdi(html) {
  return String(html).match(RE_UDI)?.[1]?.toLowerCase() ?? null;
}

/** @param {string} html */
export function parseIsAdmin(html) {
  return RE_ADMIN.test(String(html));
}

/**
 * Map the answer of statusDoor.php. The request asks "is the door closed?"
 * (status=1): "OK" means yes, "FAIL" means no. A moving door is reported in
 * its previous state until it reaches the new one.
 * @param {string} text
 */
export function parseDoorStatus(text) {
  const answer = String(text).trim();
  if (answer === 'OK') return DOOR_STATES.CLOSED;
  if (answer === 'FAIL') return DOOR_STATES.OPEN;
  // An HTML page instead of the short answer: the session expired and the
  // box served its login page.
  if (answer.includes('<')) throw new SomwebError('session', 'SOMweb session expired');
  return DOOR_STATES.UNKNOWN;
}

/** Minimal cookie jar: name=value pairs, attributes ignored (one host only). */
class CookieJar {
  #cookies = new Map();

  store(headers) {
    const lines =
      typeof headers.getSetCookie === 'function'
        ? headers.getSetCookie()
        : [headers.get('set-cookie')].filter(Boolean);
    for (const line of lines) {
      const [pair] = line.split(';');
      const index = pair.indexOf('=');
      if (index > 0) this.#cookies.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
    }
  }

  header() {
    return [...this.#cookies].map(([name, value]) => `${name}=${value}`).join('; ');
  }

  clear() {
    this.#cookies.clear();
  }
}

export class SomwebClient {
  #baseUrl;
  #username;
  #password;
  #fetch;
  #timeoutMs;
  #cookies = new CookieJar();
  #webToken = null;

  /**
   * @param {object} options
   * @param {string} options.baseUrl https://<udi>.somweb.world or http://<box>
   * @param {string} options.username
   * @param {string} options.password
   * @param {typeof fetch} [options.fetch] injected in the tests
   * @param {number} [options.timeoutMs]
   */
  constructor({ baseUrl, username, password, fetch = globalThis.fetch, timeoutMs = 15000 }) {
    this.#baseUrl = baseUrl;
    this.#username = username;
    this.#password = password;
    this.#fetch = fetch;
    this.#timeoutMs = timeoutMs;
  }

  get baseUrl() {
    return this.#baseUrl;
  }

  get authenticated() {
    return this.#webToken !== null;
  }

  // One request, redirects followed by hand so the cookies they set are kept.
  async #request(method, path, body) {
    let url = new URL(path, this.#baseUrl).toString();
    let currentMethod = method;
    let currentBody = body;
    for (let hop = 0; hop < 5; hop += 1) {
      const headers = { Accept: 'text/html,*/*' };
      const cookie = this.#cookies.header();
      if (cookie) headers.Cookie = cookie;
      if (currentBody !== undefined) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded';
      }
      let response;
      try {
        response = await this.#fetch(url, {
          method: currentMethod,
          headers,
          body: currentBody,
          redirect: 'manual',
          signal: AbortSignal.timeout(this.#timeoutMs),
        });
      } catch (err) {
        throw new SomwebError('network', `SOMweb unreachable (${err.name ?? 'Error'})`);
      }
      this.#cookies.store(response.headers);
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        url = new URL(location, url).toString();
        currentMethod = 'GET';
        currentBody = undefined;
        continue;
      }
      if (response.status >= 400) {
        throw new SomwebError('http', `SOMweb answered HTTP ${response.status}`);
      }
      return response.text();
    }
    throw new SomwebError('http', 'SOMweb redirected too many times');
  }

  /**
   * Log in. Resolves the doors and the box identity found on the page.
   * @returns {Promise<{ udi: string | null, isAdmin: boolean, doors: { id: number, name: string }[] }>}
   */
  async authenticate() {
    this.#cookies.clear();
    this.#webToken = null;
    const form = new URLSearchParams({
      login: this.#username,
      pass: this.#password,
      'send-login': 'Sign in',
    }).toString();
    const html = await this.#request('POST', '/index.php', form);
    const token = parseWebToken(html);
    if (!token) {
      throw new SomwebError('auth', 'SOMweb refused the user name or the password');
    }
    this.#webToken = token;
    return { udi: parseUdi(html), isAdmin: parseIsAdmin(html), doors: parseDoors(html) };
  }

  /**
   * @param {number} doorId
   * @returns {Promise<'open' | 'closed' | 'unknown'>}
   */
  async getDoorStatus(doorId) {
    const text = await this.#request(
      'GET',
      `/isg/statusDoor.php?numdoor=${encodeURIComponent(doorId)}&status=1&bit=0`,
    );
    return parseDoorStatus(text);
  }

  /**
   * Start the door: opens a closed door, closes an open one. Resolves once the
   * box accepted the command, not once the door finished moving.
   * @param {number} doorId
   */
  async toggleDoor(doorId) {
    if (!this.#webToken) throw new SomwebError('session', 'Not logged in to SOMweb');
    const text = await this.#request(
      'GET',
      `/isg/opendoor.php?numdoor=${encodeURIComponent(doorId)}&status=0&webtoken=${encodeURIComponent(this.#webToken)}`,
    );
    const answer = String(text).trim();
    if (answer === 'OK') return;
    if (answer.includes('<')) throw new SomwebError('session', 'SOMweb session expired');
    throw new SomwebError('refused', 'SOMweb refused the command');
  }
}
