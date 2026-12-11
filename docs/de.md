# Sommer Connect

Steuern Sie Ihre **SOMMER**-Garagentore, Einfahrtstore und Schranken, die mit einer **SOMweb**-Box verbunden sind, aus Gladys heraus wie mit der SOMMER-App: öffnen, schließen, sehen, ob das Tor offen ist, und in Szenen darauf reagieren.

## Voraussetzungen

- Eine SOMMER SOMweb-Box, in der SOMMER-App bereits mit Ihren Toren eingerichtet.
- Ein SOMweb-Benutzer für Gladys (legen Sie in SOMweb einen eigenen an: Sie können ihn sperren, ohne die anderen zu berühren).
- Für den Cloud-Zugriff: in SOMweb aktivierter **Fernzugriff** und die **UDI** der Box (auf dem Etikett oder unter **Information** in der SOMweb-Weboberfläche).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Sommer Connect** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Im Reiter **Konfiguration** der Integration:

- **SOMweb-UDI**: für den Weg über die SOMweb-Cloud (`https://<UDI>.somweb.world`).
- **Lokale Adresse** (optional): die IP-Adresse der Box im Heimnetz, z. B. `192.168.1.20`. Vergeben Sie im Router eine feste Adresse.
- SOMweb-**Benutzername** und **Passwort**.
- **Aktualisierungsintervall**: wie oft der Torzustand gelesen wird (standardmäßig 30 s). Nach einem Befehl 90 s lang alle 5 s.
- **Lokale Verbindung bevorzugen**: Mit UDI und lokaler Adresse nutzt die Integration zuerst das Heimnetz und wechselt zur Cloud, wenn es nicht antwortet (umgekehrt, wenn die Option aus ist). Das Abzeichen jedes Geräts zeigt den genutzten Weg, nach einem Wechsel mit orangem Punkt.

Füllen Sie mindestens die UDI **oder** die lokale Adresse aus. Klicken Sie auf **Verbindung testen**: Die Meldung nennt den Weg und die gefundenen Tore.

## Verwendung

Öffnen Sie den Reiter **Suche**: Jedes Tor der Box erscheint dort mit zwei Funktionen:

- **Door** (Tor): die Tasten Öffnen und Schließen. SOMweb kann ein fahrendes Tor nicht anhalten, die Stopp-Taste wird abgelehnt.
- **Closed** (Geschlossen): ein Öffnungssensor (geschlossen / offen), im Verlauf gespeichert und in Szenenbedingungen nutzbar.

SOMweb meldet den Endzustand des Tores: Während der Fahrt behält es seinen vorherigen Zustand (ein schließendes Tor bleibt „offen“, bis es ganz geschlossen ist).

## Szenen und Dashboards

**Auslöser**

- **SOMMER-Tor geöffnet oder geschlossen**: Ein Tor ist fertig geöffnet oder geschlossen, über Gladys, einen Handsender oder die SOMMER-App. Filter nach Tor und neuem Zustand; Variablen: `door_name`, `state` (`open` oder `closed`).
- **SOMweb-Verbindung verloren oder wiederhergestellt**: Die Box antwortet nicht mehr oder wieder. Filter nach Ereignis; Variablen: `status` (`lost` oder `restored`), `message`.

**Aktionen**

- **SOMMER-Tor öffnen oder schließen**: öffnen, schließen oder starten (umschalten). Öffnen und Schließen tun nichts, wenn das Tor schon so steht. Ausgaben: `command_sent`, `previous_state`.
- **Zustand eines SOMMER-Tores lesen**: fragt SOMweb nach dem aktuellen Zustand. Ausgaben: `state`, `is_open`.

**Widget „SOMMER-Tore“**: die Zahl der offenen Tore, der Zustand jedes Tores und der Verbindungsweg. Wählen Sie in den Einstellungen ein Tor (oder haben Sie nur eines), um die Tasten **Öffnen** (mit Bestätigung) und **Schließen** zu erhalten. Die Taste **Aktualisieren** liest die Tore neu.

## Sicherheit

Das SOMweb-Passwort bleibt in der Gladys-Konfiguration und wird nie in die Logs geschrieben. Ein aus der Ferne geöffnetes Garagentor öffnet Ihr Haus: Schützen Sie den Zugang zu Gladys und prüfen Sie Ihre Szenen.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-sommer-connect/issues).
