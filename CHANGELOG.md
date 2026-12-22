# Changelog

All notable changes to UV Willak are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html):

- **MAJOR** for changes that break existing clients: the API contract (`contract/contract-fixtures.json`),
  SMS commands, or app data stored on the phone.
- **MINOR** for new features that keep existing clients working.
- **PATCH** for fixes and documentation.

## [Unreleased]

## [0.1.0] - 2026-12-22

First public release: the prototype built for the YOSW 2026 Ideathon, Challenge 6 ("Semáforo UV").

### Added

- Android app (React Native + Expo): three-colour UV traffic light with the WHO 5-level scale, time to sunburn by
  skin type, best hours to work outdoors, farming advice by crop and growth stage, offline estimate from the cached
  forecast, local notifications, optional GPS and map, and an "¿Y si el UV fuera…?" simulator.
- FastAPI backend: WHO classification, clear-sky UV correction, exposure and planner, opt-in alerts, JWT accounts,
  and an SMS / WhatsApp pull model (`UV`, `HORA`, `CULTIVO`, `ETAPA`, `PIEL`, `IDIOMA`, `ALERTA`, `AYUDA`) that
  tolerates typos such as `UB`.
- Backup web app (React PWA) with an SMS simulator, served by the API from the same origin.
- Shared contract fixtures so the Python and TypeScript implementations compute the same thresholds and formulas.
- Release packaging: a signed Android APK and a Docker image on GHCR
  (`ghcr.io/iceorsantiago/uv-traffic-light`) built by a GitHub Actions workflow on `v*` tags, SHA-256 checksums,
  and `docker-compose.yml` for a one-command setup.

### Known limitations

- No public backend is running yet, so the APK is a **demo build**: without a reachable server it shows no live UV
  reading, only the parts that work offline.
- Not tested on a physical phone; the clear-sky correction is not validated against a local UV meter; Kichwa
  translations are an unreviewed draft and are off by default.

[Unreleased]: https://github.com/iceorsantiago/uv-traffic-light/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/iceorsantiago/uv-traffic-light/releases/tag/v0.1.0
