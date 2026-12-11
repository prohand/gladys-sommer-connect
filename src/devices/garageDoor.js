// -----------------------------------------------------------------------------
// Garage door (or gate, barrier) driven by a SOMMER operator through SOMweb.
//
// One Gladys device per door of the SOMweb box, with two features:
//   - `state`: the cover control (open / close buttons in Gladys);
//   - `opening`: an opening sensor reporting whether the door is closed,
//     kept in history and usable in the scene conditions.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { DOOR_STATES } from '../somweb.js';

export const DEVICE_TYPE = 'door';

export const FEATURE_KEYS = Object.freeze({ STATE: 'state', OPENING: 'opening' });

// Values of a shutter `state` feature in Gladys (its COVER_STATE constant):
// the SDK exports the categories and types, not these command values.
export const COVER_STATE = Object.freeze({ OPEN: 1, STOP: 0, CLOSE: -1 });

// An opening sensor reads 1 when the contact is closed (Gladys shows a closed
// padlock), 0 when it is open.
export const OPENING_SENSOR_VALUE = Object.freeze({ CLOSED: 1, OPEN: 0 });

/**
 * External ids of one door. The platform id is the UDI of the SOMweb box
 * (unique per box) and the door number on that box: both come from SOMweb,
 * never from the name the user gave the door.
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {string} udi
 * @param {number} doorId
 */
export function doorIds(gladys, udi, doorId) {
  return gladys.externalIds(DEVICE_TYPE, `${udi}-${doorId}`);
}

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {string} udi
 * @param {{ id: number, name: string }} door
 */
export function buildDevice(gladys, udi, door) {
  const ids = doorIds(gladys, udi, door.id);
  return {
    name: door.name || `SOMMER ${door.id}`,
    external_id: ids.device,
    // The integration reads the doors with its own timer (one login for all
    // the doors of the box), not through the Gladys poll scheduler.
    should_poll: false,
    params: [{ name: 'door_number', value: String(door.id) }],
    features: [
      {
        name: 'Door',
        external_id: ids.feature(FEATURE_KEYS.STATE),
        category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
        type: DEVICE_FEATURE_TYPES.SHUTTER.STATE,
        min: COVER_STATE.CLOSE,
        max: COVER_STATE.OPEN,
        read_only: false,
        has_feedback: true,
        keep_history: false,
      },
      {
        name: 'Closed',
        external_id: ids.feature(FEATURE_KEYS.OPENING),
        category: DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/**
 * States to publish for a door state ('unknown' publishes nothing).
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {string} udi
 * @param {number} doorId
 * @param {string} state
 */
export function doorStates(gladys, udi, doorId, state) {
  if (state !== DOOR_STATES.OPEN && state !== DOOR_STATES.CLOSED) return [];
  const ids = doorIds(gladys, udi, doorId);
  const open = state === DOOR_STATES.OPEN;
  return [
    {
      device_feature_external_id: ids.feature(FEATURE_KEYS.STATE),
      state: open ? COVER_STATE.OPEN : COVER_STATE.CLOSE,
    },
    {
      device_feature_external_id: ids.feature(FEATURE_KEYS.OPENING),
      state: open ? OPENING_SENSOR_VALUE.OPEN : OPENING_SENSOR_VALUE.CLOSED,
    },
  ];
}

/**
 * Turn a Gladys command on the `state` feature into a door command.
 * @param {number} value
 * @returns {'open' | 'close' | 'stop' | null}
 */
export function commandFromValue(value) {
  const number = Number(value);
  if (number === COVER_STATE.OPEN) return 'open';
  if (number === COVER_STATE.CLOSE) return 'close';
  if (number === COVER_STATE.STOP) return 'stop';
  return null;
}
