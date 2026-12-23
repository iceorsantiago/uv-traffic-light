# UV Willak · UV-index traffic light for Urcuquí, Ecuador

[![CI](https://github.com/iceorsantiago/uv-traffic-light/actions/workflows/ci.yml/badge.svg)](https://github.com/iceorsantiago/uv-traffic-light/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688)
![React Native](https://img.shields.io/badge/Expo-React%20Native-000020)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

UV Willak turns the ultraviolet index at Yachay Tech and Urcuquí (Imbabura, Ecuador, 2,300 m above sea level, on the equator) into a three-colour traffic light with health and farming advice. It has an Android app, a FastAPI backend, a backup web app (PWA), and an **SMS pull model** for farmers without mobile data: text `UV` and get a reply under 160 characters, even with a typo (`UB`).

Built for the **YOSW 2026 Ideathon, Challenge 6 ("Semáforo UV")**, October 2026. The user interface is in Spanish.

<table>
<tr>
<td width="400" valign="top"><img src="docs/demo.gif" width="390" alt="Demo of the web app in a phone layout: the UV traffic light for Yachay Tech, the hourly UV chart, dragging the &quot;what if the UV were…&quot; slider from green to red while the minutes to sunburn drop, and the SMS simulator answering the misspelled command UB and the command HORA."></td>
<td valign="top">

**In the demo** (web app, phone layout)

1. **Hoy**: the UV traffic light for Yachay Tech, with health advice for the current reading.
2. **Horas**: the hourly UV chart, to pick when to work outdoors.
3. **¿Y si el UV fuera…?**: dragging the slider from green to red; the WHO advice and the minutes to sunburn for each skin type change with it.
4. **SMS**: the simulator answers the misspelled command `UB` and the command `HORA` in under 160 characters.

The demo was recorded at night, so the live reading is 0.0 (green); the slider shows the red range.

</td>
</tr>
</table>

## Download and install

Latest version: **[v0.1.0](https://github.com/iceorsantiago/uv-traffic-light/releases/latest)** · changes in [CHANGELOG.md](CHANGELOG.md)

**Android app (APK).** Download `uv-willak-v0.1.0.apk` and `SHA256SUMS.txt` from the release, check the file, then open it on the phone and allow installing from that source (or use `adb install`).

```bash
curl -fLO https://github.com/iceorsantiago/uv-traffic-light/releases/download/v0.1.0/uv-willak-v0.1.0.apk \
     -fLO https://github.com/iceorsantiago/uv-traffic-light/releases/download/v0.1.0/SHA256SUMS.txt
sha256sum -c SHA256SUMS.txt
adb install uv-willak-v0.1.0.apk
```

> **Demo build — offline / no live data.** No public backend is running yet, so the v0.1.0 APK cannot fetch live UV readings: the home screen shows «Sin lectura» instead of a number, while the crop guide, profile and other screens work on the phone alone. To try the whole system, run the API and web app below.

**API + web app (Docker).** One command, then open http://localhost:8000 (the demo profile uses the fake number +593990000000):

```bash
docker run --rm -p 8000:8000 -e SEED_DEMO=true ghcr.io/iceorsantiago/uv-traffic-light:0.1.0
# or, from a clone of this repo (keeps the database in a volume):
docker compose up -d
```

![Web app, desktop](docs/screenshots/web-desktop.png)

## Why

Near the equator and at altitude, UV is high almost every day. Using our 2023–2025 data with red starting at UVI 6, **between 94.6 % (raw Open-Meteo model) and 97.0 % (corrected series) of days reach red** for at least an hour, almost always between 10:00 and 15:00 (`analysis/output/results.json`). People need a simple signal and a concrete action, not a raw number.

## Features

- **Traffic light + WHO scale:** green below UVI 3, yellow from 3 to 5.9, red from 6, with the WHO 5-level bar.
- **Time to sunburn** by Fitzpatrick skin type (educational estimate) and **best hours** to work outdoors.
- **Farming advice** by crop and growth stage (heuristics, not yet reviewed by an agronomist).
- **Offline-first:** without signal the app estimates the current UV from the cached forecast, always labelled as an estimate with its age. With no trustworthy data it shows no number.
- **Local notifications** when UV rises to yellow or red; optional GPS and map.
- **SMS / WhatsApp pull:** commands `UV`, `HORA`, `CULTIVO`, `ETAPA`, `PIEL`, `IDIOMA`, `ALERTA`, `AYUDA`, with Damerau-Levenshtein typo tolerance; Twilio webhook (TwiML) and an endpoint for a future ESP32 + SIM800L gateway.
- **Data transparency:** every UV value says where it comes from (model, estimate or last reading) and whether it is validated.

## Architecture

```mermaid
flowchart LR
  APP["Android app<br/>React Native + Expo"] --> API
  PWA["Backup web app<br/>React + Vite (PWA)"] --> API
  SMS["SMS / WhatsApp<br/>'UV'"] --> GW{"Gateway<br/>Twilio · simulator · ESP32"} --> API
  API["FastAPI backend"] --> NLP["Typo-tolerant<br/>command parser"]
  API --> DB[("SQLite / Postgres<br/>SQLAlchemy")]
  API --> UV["UV provider<br/>Open-Meteo, cache + stale fallback"]
  API --> ALR["Opt-in alerts"]
```

| Folder | What it is |
|---|---|
| `backend/` | FastAPI API: WHO classification, clear-sky UV correction, burn time, planner, messaging, alerts, JWT accounts. 114 `pytest` tests |
| `mobile/` | The product: React Native + Expo Android app (Now, Hours, My field, Profile, Data, SMS screens). 223 Jest tests, strict TypeScript |
| `frontend/` | Backup PWA and SMS simulator (React + Vite + TypeScript), served by the API from the same origin. 88 Vitest tests |
| `contract/` | `contract-fixtures.json`: thresholds and formulas that Python and TypeScript must compute identically. All three suites read it, so a threshold changed in one place fails a test |
| `analysis/` | Reproducible study of 2023–2025 UV data (download, cross-validation of sources, figures) |
| `docs/` | Architecture, design, UV validation protocol, mobile plan, agronomy and Kichwa review sheets (Spanish) |
| `Dockerfile`, `docker-compose.yml`, `render.yaml` | Multi-stage image (Node build of the PWA → slim Python), non-root user, `HEALTHCHECK`; one-command local setup; Render blueprint with generated secrets |

## Engineering notes

- **One source of truth across languages:** the contract fixtures keep the Python API, the TypeScript app and the web app in step.
- **Container:** pinned dependencies, dependency layer cached separately, runs as UID 10001, health check on `/api/health`, `PORT` taken from the platform.
- **Secrets:** `.env` is never committed; Render generates `PHONE_HASH_SECRET`, `JWT_SECRET` and `GATEWAY_TOKEN`. Phone numbers are stored hashed.
- **CI (GitHub Actions):** backend tests, mobile tests + typecheck, web tests + build, Docker build with a live health check, and a gitleaks secret scan. Actions are pinned to commit SHAs.
- **Releases:** pushing a `vX.Y.Z` tag runs the same checks, builds an APK signed with a key kept in GitHub Secrets, pushes the image to GHCR and publishes a GitHub Release with SHA-256 checksums ([`release.yml`](.github/workflows/release.yml), steps in [CONTRIBUTING.md](CONTRIBUTING.md)).

## Run it

Requirements: Python 3.12+, Node 20+ (CI uses 24), Docker optional.

```bash
# Everything in one container (API + web app) on http://localhost:8000
docker build -t uv-willak .
docker run --rm -p 8000:8000 -e SEED_DEMO=true uv-willak
curl http://localhost:8000/api/health
curl -X POST http://localhost:8000/api/messages/simulate -H "Content-Type: application/json" \
     -d '{"phone":"+593990000000","text":"UB"}'
```

```bash
# API for development
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp ../.env.example .env
uvicorn app.main:app --reload --port 8000      # interactive docs: http://localhost:8000/docs

# Android app (another terminal): Expo Go or an emulator
cd mobile && npm ci && cp .env.example .env   # EXPO_PUBLIC_API_URL=http://10.0.2.2:8000 for the emulator
npx expo start
```

Tests:

```bash
cd backend && pytest -q            # 114 passed
cd mobile && npm test && npm run typecheck   # 223 passed
cd frontend && npm test            # 88 passed
```

Reproduce the data analysis: `pip install -r analysis/requirements.txt && python analysis/uv_analysis.py`.

Environment variables are documented in [`.env.example`](.env.example) and [`mobile/.env.example`](mobile/.env.example).

## Status and limits

An ideathon prototype, honestly labelled:

- Tested: all automated suites, the Docker image (build, health check, live UV reading, SMS simulator), the main screens in an Android emulator during the ideathon.
- **Not done:** testing on a physical phone, a public deployment (the Render blueprint is ready but no service is running), real Twilio messages, the ESP32 gateway (endpoint only), push notifications and widgets.
- **The clear-sky correction is not validated** against a local UV meter; the two scenarios differ a lot at the "extreme" level. See `docs/UV_VALIDATION_PROTOCOL.md`.
- Kichwa translations are an unreviewed draft and are off by default.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, the checks to run and how releases are made.

## Credits

- Design and implementation: [iceorsantiago](https://github.com/iceorsantiago), team lead of team UVbyTheOreos at Yachay Tech. Teammates contributed the methodology write-up and small fixes during the ideathon.
- Campus illustration in the logo and app icon: Compufest / Yachay Tech.
- UV data: [Open-Meteo](https://open-meteo.com) and NASA POWER. UV risk scale: World Health Organization.

Code is released under the MIT License (see [LICENSE](LICENSE)). The campus illustration is not covered by that licence.
