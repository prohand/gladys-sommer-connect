# Sommer Connect

Open, close and watch your **SOMMER** garage doors, gates and barriers from Gladys, through a **SOMweb** box: the SOMweb cloud (`https://<UDI>.somweb.world`) and/or the box address on the home network, the same protocol as the SOMMER app and the Home Assistant SOMweb integration.

_Ouvrez, fermez et surveillez vos portes de garage et portails SOMMER via SOMweb._

- One Gladys device per door: open / close control and an opening sensor.
- Local first with cloud fallback (or the reverse), shown on each device badge.
- Scene triggers (door opened or closed, connection lost or restored), scene actions (operate a door, read its state) and a dashboard widget.

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-sommer-connect/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Sommer Connect** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-sommer-connect · Open in a codespace: https://codespaces.new/prohand/gladys-sommer-connect

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-sommer-connect:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
