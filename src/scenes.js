// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`). Each handler receives the RESOLVED
// fields (scene variables substituted, defaults applied, validated by the
// core) and resolves the declared outputs, scalars only. Throwing fails that
// action only: the scene continues.
//
// No action fires a scene trigger itself (no loop): the door_state_changed
// trigger comes from the next read, once the door actually moved.
// -----------------------------------------------------------------------------

export const SCENE_ACTIONS = {
  /**
   * Open, close or start a door.
   * @param {{ hub: import('./hub.js').SommerHub, fields: Record<string, unknown> }} ctx
   */
  async operate_door({ hub, fields }) {
    const result = await hub.operate(String(fields.device), String(fields.command ?? 'toggle'));
    return { command_sent: result.sent, previous_state: result.previousState };
  },

  /**
   * Read the live state of a door, for the conditions that follow.
   * @param {{ hub: import('./hub.js').SommerHub, fields: Record<string, unknown> }} ctx
   */
  async get_door_state({ hub, fields }) {
    const state = await hub.readDoor(String(fields.device));
    return { state, is_open: state === 'open' };
  },
};
