// -----------------------------------------------------------------------------
// Integration configuration.
//
// The values are filled in by the user from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults and
// normalizes the received object, so the rest of the code never deals with
// `undefined`, strings typed in a number field or a half-typed address.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// manifest `config_schema` (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  // SOMweb UDI (printed on the box, shown under "Information" in SOMweb): the
  // cloud address is https://<udi>.somweb.world.
  udi: '',
  // Optional address of the SOMweb box on the home network.
  local_url: '',
  username: '',
  password: '',
  // Seconds between two reads of the door states.
  poll_interval: 30,
  // Reserved key (NOT in config_schema): the manifest declares both 'local'
  // and 'cloud' transports, so Gladys shows a "Prefer the local connection"
  // toggle and sends the user's choice here. Read-only, defaults to true.
  GLADYS_PREFER_LOCAL: true,
};

export const POLL_INTERVAL_MIN = 10;
export const POLL_INTERVAL_MAX = 3600;

/**
 * The UDI is an hexadecimal identifier: anything else is refused, because it
 * becomes a host name (https://<udi>.somweb.world).
 * @param {unknown} value
 */
export function normalizeUdi(value) {
  const udi = String(value ?? '')
    .trim()
    .toLowerCase();
  return /^[0-9a-f]{4,64}$/.test(udi) ? udi : '';
}

/**
 * Accept "192.168.1.20", "somweb.local:8080" or "http://192.168.1.20/" and
 * return a base URL without trailing slash, or '' when it is not usable.
 * @param {unknown} value
 */
export function normalizeLocalUrl(value) {
  const raw = String(value ?? '').trim();
  if (raw === '') return '';
  const withScheme = /^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

function clampInterval(value) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds)) return DEFAULT_CONFIG.poll_interval;
  return Math.min(POLL_INTERVAL_MAX, Math.max(POLL_INTERVAL_MIN, Math.round(seconds)));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    udi: normalizeUdi(raw.udi),
    local_url: normalizeLocalUrl(raw.local_url),
    username: String(raw.username ?? '').trim(),
    password: String(raw.password ?? ''),
    poll_interval: clampInterval(raw.poll_interval ?? DEFAULT_CONFIG.poll_interval),
    // The preference is a boolean; anything but an explicit false means true.
    GLADYS_PREFER_LOCAL: raw.GLADYS_PREFER_LOCAL !== false,
  };
}

/**
 * True when the integration has enough to log in: an address (cloud or
 * local) and the credentials of a SOMweb user.
 * @param {ReturnType<typeof normalizeConfig>} config
 */
export function isConfigured(config) {
  return Boolean((config.udi || config.local_url) && config.username && config.password);
}
