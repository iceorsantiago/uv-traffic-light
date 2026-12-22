# Contributing to UV Willak

Thanks for helping. Issues and pull requests are welcome in English or Spanish. The app's user interface is in
Spanish; keep new user-facing text in Spanish.

## Set up

Requirements: Python 3.12+, Node 24 (20+ works), Docker optional.

```bash
# Backend (FastAPI)
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
cp ../.env.example .env
uvicorn app.main:app --reload --port 8000        # http://localhost:8000/docs

# Android app (Expo): Expo Go, an emulator or a development build
cd mobile && npm ci && cp .env.example .env    # EXPO_PUBLIC_API_URL=http://10.0.2.2:8000 for the emulator
npx expo start

# Web app (PWA), proxied to the API by Vite
cd frontend && npm ci && npm run dev
```

Or run the API and the web app together: `docker compose up -d` (http://localhost:8000).

## Before you open a pull request

Run the suites for the parts you touched. CI runs all of them, plus a Docker build with a health check and a
gitleaks secret scan.

```bash
cd backend && pytest -q
cd mobile && npm run typecheck && npm test
cd frontend && npm test && npm run build
```

- **Python and TypeScript must agree.** The app repeats the UV classification, burn time, planner and advice in
  TypeScript so it works offline. If you change that logic in the backend, regenerate the shared fixtures and
  sync the knowledge base:

  ```bash
  python backend/tests/gen_contract_fixtures.py
  cd mobile && npm run sync:knowledge && npm test
  ```

- Never commit secrets (`.env`, keystores, tokens), build output (`dist/`, `mobile/android/`) or large binaries.
- Keep pull requests small and focused: one fix or feature, no unrelated refactors.
- Health and farming advice is safety-relevant. Cite a source for new advice and keep estimates labelled as
  estimates.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org/):
`feat(mobile): …`, `fix(backend): …`, `docs: …`, `test: …`, `build(docker): …`, `ci: …`, `chore(release): …`.

## Releases (maintainers)

Versions follow [Semantic Versioning](https://semver.org/); see the rules at the top of [CHANGELOG.md](CHANGELOG.md).

1. Move the `[Unreleased]` entries in `CHANGELOG.md` to a new `## [X.Y.Z] - YYYY-MM-DD` section and update the
   links at the bottom.
2. Set the version `X.Y.Z` in `mobile/app.json`, `mobile/package.json`, `mobile/src/config.ts` (`APP_VERSION`),
   `frontend/package.json` and `backend/app/main.py`, and increase `android.versionCode` in `mobile/app.json` by 1.
   `scripts/check-version.sh X.Y.Z` checks them all.
3. Merge to `main`, then tag and push: `git tag -a vX.Y.Z -m "UV Willak vX.Y.Z" && git push origin vX.Y.Z`.

The [release workflow](.github/workflows/release.yml) then runs CI, builds the signed APK and the Docker image,
pushes `ghcr.io/iceorsantiago/uv-traffic-light:X.Y.Z` and publishes the GitHub Release with `SHA256SUMS.txt`.
It needs these repository settings:

| Kind | Name | What |
|---|---|---|
| Secret | `ANDROID_KEYSTORE_BASE64` | `base64 -w0` of the release keystore |
| Secret | `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Its passwords and key alias |
| Variable (optional) | `API_URL` | HTTPS URL of a deployed backend. Without it the APK is an offline demo build |

Losing the keystore means installed apps can never be updated, so keep an offline backup of it.
