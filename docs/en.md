# Sommer Connect

Control your **SOMMER** garage doors, gates and barriers connected to a **SOMweb** box from Gladys, like with the SOMMER app: open, close, see whether the door is open, and react in your scenes.

## Requirements

- A SOMMER SOMweb box, already set up with your doors in the SOMMER app.
- A SOMweb user for Gladys (create a dedicated one in SOMweb: you can revoke it without touching the others).
- For the cloud access: **remote access** enabled in SOMweb, and the **UDI** of the box (on its label, or under **Information** in the SOMweb web interface).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Sommer Connect** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

In the **Configuration** tab of the integration:

- **SOMweb UDI**: to go through the SOMweb cloud (`https://<UDI>.somweb.world`).
- **Local address** (optional): the IP address of the box on your network, e.g. `192.168.1.20`. Make it fixed in your router.
- SOMweb **user name** and **password**.
- **Refresh interval**: how often the door states are read (30 s by default). After a command, they are read every 5 s for 90 s.
- **Prefer the local connection**: with both the UDI and the local address, the integration goes through the home network first and falls back to the cloud when it does not answer (or the other way round when the option is off). The badge of each device shows the route in use, with an orange dot after a fallback.

Fill in at least the UDI **or** the local address. Click **Test the connection**: the message gives the route in use and the doors found.

## Usage

Open the **Discovery** tab: every door of the box is listed, with two features:

- **Door**: the open and close buttons. SOMweb cannot stop a moving door, so the stop button is refused.
- **Closed**: an opening sensor (closed / open), kept in history and usable in scene conditions.

SOMweb reports the final state of the door: while it moves, it keeps its previous state (a closing door stays "open" until it is fully closed).

## Scenes and dashboards

**Triggers**

- **SOMMER door opened or closed**: a door finished opening or closing, from Gladys, a remote or the SOMMER app. Filter by door and by new state; variables: `door_name`, `state` (`open` or `closed`).
- **SOMweb connection lost or restored**: the box stopped answering, or answers again. Filter by event; variables: `status` (`lost` or `restored`), `message`.

**Actions**

- **Open or close a SOMMER door**: open, close or start (toggle). Open and close do nothing when the door is already there. Outputs: `command_sent`, `previous_state`.
- **Read a SOMMER door state**: asks SOMweb for the current state. Outputs: `state`, `is_open`.

**"SOMMER doors" widget**: the number of open doors, the state of each door and the connection route. Choose a door in its settings (or have a single door) to get the **Open** (with a confirmation) and **Close** buttons. The **Refresh** button reads the doors again.

## Security

The SOMweb password stays in the Gladys configuration and is never written to the logs. Opening a garage door remotely opens your home: protect the access to Gladys and check your scenes.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-sommer-connect/issues).
