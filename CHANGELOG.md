# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-11

### Added

- First version of the Sommer Connect integration, created from the Gladys JavaScript template.
- SOMMER doors, gates and barriers of a SOMweb box as Gladys devices: open / close control and opening sensor, read every 30 s (configurable) and every 5 s for 90 s after a command.
- Access through the SOMweb cloud (UDI) and/or the local address of the box, with the "Prefer the local connection" setting, automatic fallback and a per-device transport badge.
- Scene triggers "SOMMER door opened or closed" and "SOMweb connection lost or restored".
- Scene actions "Open or close a SOMMER door" and "Read a SOMMER door state".
- "SOMMER doors" dashboard widget with the door states, the connection route and open / close buttons.
- "Test the connection" button in the Configuration screen.
- Manifest texts and documentation in English, French, German and Spanish.

### Changed

- Checked `@gladysassistant/integration-sdk` against the latest release: 0.16.1 is already the latest version.

### Removed

- The template's example devices, weather driver, actions, scene entries and widget.

[Unreleased]: https://github.com/prohand/gladys-sommer-connect/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-sommer-connect/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-sommer-connect/releases/tag/v1.1.0
