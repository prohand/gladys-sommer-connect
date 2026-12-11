// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the state of the SOMMER doors at a
// glance, the connection route, and open / close shortcuts.
//
// The content is pulled by Gladys (cached `ttl_seconds`) and nudged with
// requestWidgetRefresh when a door or the connection changes (src/app.js).
// -----------------------------------------------------------------------------

import { WIDGET_BUTTON_STYLES, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { DOOR_STATES } from './somweb.js';
import { TEXTS, STATE_LABELS, TRANSPORT_LABELS, pick, formatLocalized } from './i18n.js';

export const WIDGET_KEY = 'garage_doors';

const LABELS = {
  openDoors: { en: 'Open', fr: 'Ouvertes', de: 'Offen', es: 'Abiertas' },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  open: { en: 'Open', fr: 'Ouvrir', de: 'Öffnen', es: 'Abrir' },
  close: { en: 'Close', fr: 'Fermer', de: 'Schließen', es: 'Cerrar' },
  refresh: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
};

const STATE_COLORS = {
  [DOOR_STATES.OPEN]: WIDGET_COLORS.WARNING,
  [DOOR_STATES.CLOSED]: WIDGET_COLORS.SUCCESS,
  [DOOR_STATES.UNKNOWN]: WIDGET_COLORS.NEUTRAL,
};

const STATE_ICONS = {
  [DOOR_STATES.OPEN]: 'unlock',
  [DOOR_STATES.CLOSED]: 'lock',
  [DOOR_STATES.UNKNOWN]: 'help-circle',
};

/**
 * Widget content for a hub snapshot.
 * @param {ReturnType<import('./hub.js').SommerHub['snapshot']>} snapshot
 * @param {{ door?: string }} [settings]
 * @param {string} [language]
 */
export function buildContent(snapshot, settings = {}, language = 'en') {
  const components = [];
  const selected = settings.door
    ? snapshot.doors.filter((d) => d.externalId === settings.door)
    : [];
  const doors = selected.length > 0 ? selected : snapshot.doors;

  if (snapshot.error) {
    components.push({ type: 'text', variant: 'caption', text: snapshot.error.text });
  }

  if (doors.length > 0) {
    const known = doors.filter((door) => door.state !== DOOR_STATES.UNKNOWN);
    const open = doors.filter((door) => door.state === DOOR_STATES.OPEN).length;
    components.push({
      type: 'value',
      label: LABELS.openDoors,
      value: known.length > 0 ? `${open}/${doors.length}` : '–',
      icon: open > 0 ? 'unlock' : 'lock',
      color:
        known.length === 0
          ? WIDGET_COLORS.NEUTRAL
          : open > 0
            ? WIDGET_COLORS.WARNING
            : WIDGET_COLORS.SUCCESS,
    });
  }

  const connectionColor = !snapshot.connected
    ? WIDGET_COLORS.DANGER
    : snapshot.degraded
      ? WIDGET_COLORS.WARNING
      : WIDGET_COLORS.SUCCESS;
  components.push({
    type: 'status',
    items: [
      // Nine doors at most: the tenth row is the connection.
      ...doors.slice(0, 9).map((door) => ({
        label: door.name,
        value: pick(STATE_LABELS[door.state] ?? STATE_LABELS.unknown, language),
        icon: STATE_ICONS[door.state] ?? STATE_ICONS.unknown,
        color: STATE_COLORS[door.state] ?? WIDGET_COLORS.NEUTRAL,
      })),
      {
        label: pick(LABELS.connection, language),
        value: pick(
          TRANSPORT_LABELS[snapshot.connected ? snapshot.transport : 'unreachable'],
          language,
        ),
        icon: snapshot.connected ? 'wifi' : 'wifi-off',
        color: connectionColor,
      },
    ],
  });

  // Open / close shortcuts for one door: the one chosen in the settings, or
  // the only door of the box.
  if (doors.length === 1 && snapshot.connected) {
    const params = { door: doors[0].externalId };
    components.push(
      {
        type: 'button',
        label: LABELS.open,
        icon: 'chevrons-up',
        style: WIDGET_BUTTON_STYLES.PRIMARY,
        // Opening a garage from a screen deserves a confirmation.
        action: { key: 'open', params, confirm: true },
      },
      {
        type: 'button',
        label: LABELS.close,
        icon: 'chevrons-down',
        style: WIDGET_BUTTON_STYLES.SECONDARY,
        action: { key: 'close', params },
      },
    );
  }
  components.push({
    type: 'button',
    label: LABELS.refresh,
    icon: 'refresh-cw',
    style: WIDGET_BUTTON_STYLES.SECONDARY,
    action: { key: 'refresh' },
  });

  return { ttl_seconds: 30, components };
}

export const WIDGETS = {
  [WIDGET_KEY]: {
    /** @param {{ hub: import('./hub.js').SommerHub, settings?: Record<string, unknown>, language?: string }} ctx */
    async get({ hub, settings, language }) {
      return buildContent(hub.snapshot(), settings ?? {}, language);
    },

    /** @param {{ hub: import('./hub.js').SommerHub, actionKey: string, params?: Record<string, unknown> }} ctx */
    async action({ hub, actionKey, params }) {
      if (actionKey === 'refresh') {
        await hub.refresh();
        return TEXTS.refreshed;
      }
      if (actionKey === 'open' || actionKey === 'close') {
        const externalId = String(params?.door ?? '');
        const result = await hub.operate(externalId, actionKey);
        const name = hub.findDoor(externalId)?.name ?? '';
        return result.sent
          ? formatLocalized(TEXTS.commandSent, { name })
          : formatLocalized(TEXTS.alreadyThere, {
              name,
              state: STATE_LABELS[result.previousState],
            });
      }
      throw new Error(`Unknown widget action "${actionKey}"`);
    },
  },
};
