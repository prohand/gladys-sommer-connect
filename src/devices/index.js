// -----------------------------------------------------------------------------
// Device registry. SOMweb exposes one kind of device, the door operator
// (garage door, gate, barrier): src/devices/garageDoor.js.
// -----------------------------------------------------------------------------

import * as garageDoor from './garageDoor.js';

export { garageDoor };

// Scene triggers fired by the integration (manifest `scene_triggers`), see
// src/hub.js. test/manifest.test.js checks both lists agree.
export const SCENE_TRIGGERS = Object.freeze({
  DOOR_STATE_CHANGED: 'door_state_changed',
  CONNECTION_CHANGED: 'connection_changed',
});
export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGERS);

/**
 * Devices to publish for the doors of one SOMweb box.
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ udi: string | null, doors: { id: number, name: string }[] }} snapshot
 */
export function buildDiscoveredDevices(gladys, snapshot) {
  if (!snapshot.udi) return [];
  return snapshot.doors.map((door) => garageDoor.buildDevice(gladys, snapshot.udi, door));
}
