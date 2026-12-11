// -----------------------------------------------------------------------------
// Manifest actions: buttons of the Configuration screen. The resolved
// multi-language message is shown under the button.
// -----------------------------------------------------------------------------

import { buildDiscoveredDevices } from './devices/index.js';
import { TEXTS, TRANSPORT_LABELS, formatLocalized } from './i18n.js';

/**
 * Message describing a connection outcome.
 * @param {ReturnType<import('./hub.js').SommerHub['snapshot']>} snapshot
 */
export function connectionMessage(snapshot) {
  if (snapshot.error) return snapshot.error.text;
  const transport = TRANSPORT_LABELS[snapshot.transport];
  if (snapshot.doors.length === 0) return formatLocalized(TEXTS.connectionNoDoor, { transport });
  return formatLocalized(TEXTS.connectionOk, {
    transport,
    count: snapshot.doors.length,
    names: snapshot.doors.map((door) => door.name).join(', '),
  });
}

export const ACTIONS = {
  /**
   * Log in again with the saved configuration, list the doors and publish
   * them in the Discovery screen.
   * @param {{ gladys: import('@gladysassistant/integration-sdk').GladysIntegration, hub: import('./hub.js').SommerHub }} ctx
   */
  async test_connection({ gladys, hub }) {
    const snapshot = await hub.connect();
    if (snapshot.connected) {
      await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, snapshot));
    }
    return connectionMessage(snapshot);
  },
};
