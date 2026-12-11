// -----------------------------------------------------------------------------
// Texts shown by the code (action results, connection status, widget). Every
// text exists in the four languages of the manifest; Gladys picks the user's
// one in the multi-language objects, `pick` does it where a plain string is
// required (widget status values).
// -----------------------------------------------------------------------------

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/**
 * @param {Record<string, string>} text multi-language object
 * @param {string} [language]
 */
export function pick(text, language) {
  const short = String(language ?? 'en')
    .slice(0, 2)
    .toLowerCase();
  return text[short] ?? text.en;
}

/** Replace `{name}` placeholders in every language of a text. */
export function format(text, values) {
  return Object.fromEntries(
    Object.entries(text).map(([lang, value]) => [
      lang,
      value.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match)),
    ]),
  );
}

export const TEXTS = {
  notConfigured: {
    en: 'Enter the SOMweb UDI (or its local address), a user name and a password.',
    fr: "Saisissez l'UDI SOMweb (ou son adresse locale), un nom d'utilisateur et un mot de passe.",
    de: 'Geben Sie die SOMweb-UDI (oder die lokale Adresse), Benutzername und Passwort ein.',
    es: 'Introduzca el UDI de SOMweb (o su dirección local), un usuario y una contraseña.',
  },
  authFailed: {
    en: 'SOMweb refused the user name or the password.',
    fr: "SOMweb a refusé le nom d'utilisateur ou le mot de passe.",
    de: 'SOMweb hat den Benutzernamen oder das Passwort abgelehnt.',
    es: 'SOMweb rechazó el usuario o la contraseña.',
  },
  unreachable: {
    en: 'SOMweb is unreachable: check the UDI, the address and that remote access is enabled.',
    fr: "SOMweb est injoignable : vérifiez l'UDI, l'adresse et que l'accès à distance est activé.",
    de: 'SOMweb ist nicht erreichbar: UDI, Adresse und aktivierten Fernzugriff prüfen.',
    es: 'SOMweb no responde: compruebe el UDI, la dirección y que el acceso remoto esté activo.',
  },
  noUdi: {
    en: 'The SOMweb UDI could not be read: enter it in the configuration.',
    fr: "L'UDI SOMweb n'a pas pu être lu : saisissez-le dans la configuration.",
    de: 'Die SOMweb-UDI konnte nicht gelesen werden: Bitte in der Konfiguration eingeben.',
    es: 'No se pudo leer el UDI de SOMweb: introdúzcalo en la configuración.',
  },
  localFallback: {
    en: 'Local address unreachable, using the SOMweb cloud.',
    fr: 'Adresse locale injoignable, passage par le cloud SOMweb.',
    de: 'Lokale Adresse nicht erreichbar, SOMweb-Cloud wird verwendet.',
    es: 'Dirección local inaccesible, se usa la nube SOMweb.',
  },
  cloudFallback: {
    en: 'SOMweb cloud unreachable, using the local address.',
    fr: 'Cloud SOMweb injoignable, passage par l’adresse locale.',
    de: 'SOMweb-Cloud nicht erreichbar, lokale Adresse wird verwendet.',
    es: 'Nube SOMweb inaccesible, se usa la dirección local.',
  },
  connectionOk: {
    en: 'Connected through {transport}: {count} door(s) found ({names}).',
    fr: 'Connecté via {transport} : {count} porte(s) trouvée(s) ({names}).',
    de: 'Verbunden über {transport}: {count} Tor(e) gefunden ({names}).',
    es: 'Conectado mediante {transport}: {count} puerta(s) encontrada(s) ({names}).',
  },
  connectionNoDoor: {
    en: 'Connected through {transport}, but this SOMweb user sees no door.',
    fr: 'Connecté via {transport}, mais cet utilisateur SOMweb ne voit aucune porte.',
    de: 'Verbunden über {transport}, aber dieser SOMweb-Benutzer sieht kein Tor.',
    es: 'Conectado mediante {transport}, pero este usuario de SOMweb no ve ninguna puerta.',
  },
  unknownDoor: {
    en: 'Unknown door: refresh the discovery or choose another device.',
    fr: 'Porte inconnue : relancez la découverte ou choisissez un autre appareil.',
    de: 'Unbekanntes Tor: Suche erneut starten oder ein anderes Gerät wählen.',
    es: 'Puerta desconocida: repita la búsqueda o elija otro dispositivo.',
  },
  stopUnsupported: {
    en: 'SOMweb cannot stop a door: send open or close.',
    fr: 'SOMweb ne sait pas arrêter une porte : envoyez ouvrir ou fermer.',
    de: 'SOMweb kann ein Tor nicht anhalten: Öffnen oder Schließen senden.',
    es: 'SOMweb no puede detener una puerta: envíe abrir o cerrar.',
  },
  unknownState: {
    en: 'SOMweb does not report the state of this door: command not sent.',
    fr: "SOMweb n'indique pas l'état de cette porte : commande non envoyée.",
    de: 'SOMweb meldet den Zustand dieses Tores nicht: Befehl nicht gesendet.',
    es: 'SOMweb no indica el estado de esta puerta: orden no enviada.',
  },
  commandSent: {
    en: '{name}: command sent.',
    fr: '{name} : commande envoyée.',
    de: '{name}: Befehl gesendet.',
    es: '{name}: orden enviada.',
  },
  alreadyThere: {
    en: '{name} is already {state}.',
    fr: '{name} est déjà {state}.',
    de: '{name} ist bereits {state}.',
    es: '{name} ya está {state}.',
  },
  refreshed: {
    en: 'States refreshed.',
    fr: 'États rafraîchis.',
    de: 'Zustände aktualisiert.',
    es: 'Estados actualizados.',
  },
};

export const STATE_LABELS = {
  open: { en: 'open', fr: 'ouverte', de: 'offen', es: 'abierta' },
  closed: { en: 'closed', fr: 'fermée', de: 'geschlossen', es: 'cerrada' },
  unknown: { en: 'unknown', fr: 'inconnu', de: 'unbekannt', es: 'desconocido' },
};

export const TRANSPORT_LABELS = {
  local: { en: 'local network', fr: 'réseau local', de: 'lokales Netzwerk', es: 'red local' },
  cloud: { en: 'cloud', fr: 'cloud', de: 'Cloud', es: 'nube' },
  unreachable: { en: 'unreachable', fr: 'injoignable', de: 'nicht erreichbar', es: 'inaccesible' },
};

/** A text per language mixing a template and per-language labels. */
export function formatLocalized(template, values) {
  return Object.fromEntries(
    LANGUAGES.map((lang) => {
      const resolved = Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          typeof value === 'object' && value !== null ? pick(value, lang) : value,
        ]),
      );
      return [lang, format({ x: template[lang] ?? template.en }, resolved).x];
    }),
  );
}
