# UV Chiki (Semáforo UV) — Native Mobile App Plan

> Rebrand 2026-10-22: the app is called **UV Chiki**; "Semáforo UV" remains the challenge and concept name.

**Branch:** `main` · **Author:** Santiago · **Status:** Phases 0–2 implemented in `mobile/` (see Appendix C); Phases 3–4 not started
**Audience:** developers on UVbyTheOreos who already know the current codebase.
**Scope of this doc:** what a mobile app adds over the existing PWA, the architecture, the backend changes it forces, a phased delivery plan, and the risks. Every claim about current behaviour was read from the repo at the time of writing; file references are given so you can check them.

---

## 1. Why a mobile app, given we already have a PWA

The PWA (`frontend/`) already does semáforo, hours, campus map, profile, simulator, alerts banner and offline cache. A native app is only worth building for things a PWA **cannot do reliably on Android/iOS**:

| Capability | PWA today | Native app |
|---|---|---|
| Alerts when the app is closed | `AlertsBanner` only shows while the page is open; WhatsApp alerts need Twilio templates + cost (`ARCHITECTURE.md` limit #6) | **Push (FCM/APNs) — free, no templates.** Replaces the WhatsApp alert path |
| Works with **zero connectivity** (the stated core scenario) | Shows last cached response (`api.ts` localStorage + `sw.js`). Cannot *compute* anything new | **On-device domain logic** (classify, burn time, windows) from the cached hourly forecast, so the "now" value is correct even 6 h after last sync |
| Fallback when there is no data at all | Nothing | **One-tap "Send `UV` by SMS"** opens the native SMS composer pre-filled → existing PULL pipeline (`/api/gateway/sms`) |
| Accurate location | Fixed `LATITUDE/LONGITUDE` in `config.py` | GPS lat/lon + altitude per user (UV rises with altitude; see `clearsky.py`) |
| Home-screen presence | Install banner, no widget | **Home-screen widget** (big coloured semáforo) + lock-screen live status |
| Scheduled local reminders ("reapply sunscreen", "UV turns red at 10:40") | No | **Local notifications** scheduled from the forecast; work offline |

If a feature below does not map to one of these rows, it should stay in the PWA.

**Non-goals (explicitly out of scope for the mobile MVP):** replacing the SMS/WhatsApp PULL model, replacing the ESP32 gateway, accounts/social features, medical claims, store-grade analytics.

---

## 2. Current system, as relevant to mobile

Read from the repo; the app consumes this unchanged wherever possible.

```
backend/app/
  routers/uv.py        GET /api/health /api/meta /api/uv/current /api/uv/forecast /api/advice
  routers/farmers.py   PUT /api/farmers  POST /api/farmers/lookup      (identity = phone number)
  routers/messages.py  POST /api/messages/simulate  /webhooks/twilio  /api/gateway/sms
  services/alerts.py   check_and_dispatch(): alert only when light RISES, once per day-level
  services/messaging.py  handle_message(), SMS <=160 chars, GSM-7 only, hash_phone() = HMAC-SHA256
  domain/              classification.py (WHO 5 levels -> 3 lights), exposure.py (Fitzpatrick burn min),
                       planner.py (build_windows), advice.py + data/knowledge.json (crop x stage)
  domain/clearsky.py   (uncommitted) physical clear-sky UVI sanity check
  models.py            Farmer, AlertEvent, Outbox
frontend/src/api.ts    TS types: Level, Current, Forecast, Hour, Windows, Meta, AgroAdvice, Profile, AlertEvent
```

Facts that shape the design:

1. **`/api/uv/current` already returns everything the home screen needs** (`uvi`, `level`, `health_advice`, `exposure[]`, `stale`, `data_age_min`, `correction`, `validated`). The `validated: False` hard-coded in `uv.py` must be surfaced in the UI (see §9).
2. **`/api/uv/forecast` returns the full hourly array + windows** — enough to drive offline recomputation and local notifications.
3. **The existing TS contract in `frontend/src/api.ts` is the shared contract.** Mobile must not fork it (see §4.2).
4. **Identity is the phone number, unauthenticated.** `PUT /api/farmers` and `/lookup` accept any phone with no proof of ownership. That is tolerable for a hackathon PWA, but a mobile app that adds push tokens would let anyone redirect another person's alerts. §6.2 addresses it.
5. **Alerts are global, not per-user-location.** `AlertEvent` is a single stream; `check_and_dispatch` runs against one `UVSnapshot`. Fine for one campus; a GPS app implies a per-location model (§6.3) — or we deliberately keep one location for the MVP (recommended, §8 Phase 1).
6. **Messages are ASCII-only (`to_gsm_safe`)** because of the SMS 160-char limit. Mobile UI can use full Unicode; do **not** reuse SMS strings for the app UI.

---

## 3. Product definition

### 3.1 Users and the one-sentence promise

Primary: Imbabura farmers and Yachay Tech community with an Android phone and intermittent signal.
Promise: **"Open the app, see one colour, know whether to be in the sun — even with no signal."**

### 3.2 Screens (MVP)

| # | Screen | Content | Data source | Offline behaviour |
|---|---|---|---|---|
| 1 | **Now** (home) | Full-bleed semáforo colour, UVI number, WHO level name, health advice, "data age / not current" chip, skin-type burn time | `/api/uv/current`, recomputed locally | Recomputed from cached forecast; shows "estimated offline" chip |
| 2 | **Hours** | 24-h bar strip coloured per hour, best green windows, peak | `/api/uv/forecast` | Cached forecast, local `build_windows` |
| 3 | **My field** | Crop + stage pickers, crop advice card with `evidence` badge (heuristic/…) and references | `/api/meta`, `/api/advice` | Cached `knowledge.json` snapshot bundled in the app |
| 4 | **Profile & alerts** | Skin type, language, alert on/off + threshold, "Send UV by SMS" fallback number | local + `PUT /api/farmers` | Edits queued, synced when online |
| 5 | **SMS fallback sheet** | Explains PULL mode; button opens SMS composer to the gateway number with body `UV` | static config | Always available |
| 6 | **About / data honesty** | Source (Open-Meteo model), `validated` status, disclaimer "educational, not medical/agronomic advice", Kichwa draft notice | `/api/meta` | static |

Deferred (not MVP): campus map (`CampusMap.tsx`), message simulator (`Simulator.tsx` — a dev/demo tool, keep in PWA), widget (Phase 3).

### 3.3 Language

`es` default. `ki` (Kichwa) stays **behind the existing `enable_kichwa` flag** from `/api/meta` (`kichwa_enabled`); the app must read the flag and hide the option when false. Do not hard-code Kichwa strings in the app until reviewed by a native speaker (README pending item).

---

## 4. Technical approach

### 4.1 Stack decision

**React Native with Expo (managed workflow, EAS Build), TypeScript.**

Reasons, in order of weight:
1. The team already writes React + TypeScript; `api.ts` types and fetch/cache logic port with minimal change.
2. Expo provides what we need out of the box: `expo-notifications` (FCM/APNs + local scheduling), `expo-location`, `expo-sms` / `Linking` for the composer, `expo-secure-store`, `expo-background-fetch`/`expo-task-manager`.
3. EAS Build produces an installable APK without a local Android toolchain — critical for a hackathon timeline.

Rejected:
- **Capacitor wrapping the existing PWA:** fastest, but widget/background tasks/notifications reliability is worse and the UI remains a webview; viable *fallback* if timeline collapses (see §10).
- **Flutter/Kotlin:** no code reuse, slower for this team.

Target: **Android first** (the user base; 2G/low-end devices — note the SIM800L 2G assumption in `ARCHITECTURE.md`). iOS build is a by-product of Expo but not tested/prioritised in MVP.

### 4.2 Repo layout and shared code

Add a workspace without disturbing the current layout:

```
mobile/                    Expo app
  app/                     expo-router screens (now, hours, field, profile, about)
  src/
    api/                   client + cache (ported from frontend/src/api.ts)
    domain/                TS ports: classification, exposure, planner  (see below)
    store/                 zustand + persistence
    notifications/         scheduling + push registration
  assets/knowledge.json    bundled copy of backend/app/data/knowledge.json (build-time copy)
packages/contract/         (optional) shared types extracted from frontend/src/api.ts
```

**The offline-compute requirement forces three domain ports to TypeScript.** This is duplication of business rules, so it needs a guard:

| Python source | TS port | Notes |
|---|---|---|
| `domain/classification.py` (`classify`, thresholds <3, <6, <8, <11, WHO colours/hex) | `domain/classification.ts` | Includes **rounding to 1 decimal before thresholding** — easy to miss and a classic off-by-boundary bug |
| `domain/exposure.py` (`minutes_to_burn`, `MED_J_M2`, skin types) | `domain/exposure.ts` | Float-math must match; assert within tolerance |
| `domain/planner.py` (`build_windows`) | `domain/planner.ts` | Port the window-merging semantics exactly |

**Conformance tests (mandatory):** generate `contract-fixtures.json` from the Python implementations (script in `backend/tests/`) covering the boundary values (2.9, 3.0, 5.95, 6.0, 7.95, 8.0, 10.95, 11.0, 0) and a sample forecast; run it in both pytest and the mobile Jest suite. If the two ports drift, CI fails. The alternative (call the server for everything) defeats offline mode, so we accept duplication and test it.

### 4.3 Data and offline strategy

State machine for the **Now** screen:

```
online & fresh (data_age_min small)         -> show server /uv/current as is
online but server says stale=true           -> show value + "dato no actual" chip (server already flags it)
offline, cached forecast covers current hr  -> compute uvi_now from cached hourly (interpolate), show "estimado sin conexión" chip + last-sync age
offline, no usable cache                    -> show SMS fallback card (sheet #5), no number
```

- Cache: persist the last `/uv/forecast` (hourly for today+tomorrow if the API provides it — **verify**: `forecast` returns `s.hourly`; confirm horizon covers ≥24 h ahead, otherwise ask backend to extend) and last `/uv/current`, `/meta`, profile, with `fetchedAt`.
- Storage: `AsyncStorage`/`mmkv` for caches; `expo-secure-store` for the device token and any identifier.
- Refresh triggers: app foreground, pull-to-refresh, and a **background fetch** (≥15 min, OS-throttled — do not promise exact cadence) used only to refresh the forecast and re-schedule local notifications.
- Staleness honesty: never render a UVI without an age/estimate indicator once it is older than the server's own staleness threshold. This is a safety UX rule, not polish.

### 4.4 Notifications — two distinct mechanisms

1. **Local scheduled notifications (offline-capable, primary):** after each forecast sync, compute upcoming transitions (green→yellow, yellow→red) and "peak window starting" for today, schedule them locally. Cancel + reschedule on every sync. Opt-in per category. This needs **no server push at all** and costs nothing.
2. **Remote push (FCM) for the server's global alert** (`AlertEvent` when the level rises): replaces the WhatsApp/Twilio proactive path. Server sends via FCM HTTP v1 (Expo Push Service is acceptable for MVP). Respect the existing rule: **only on level rise**, only to opted-in users, threshold per user (`alert_threshold`).

Keep Twilio WhatsApp alerts working for non-app users; mobile push is an additional channel in `alerts.check_and_dispatch`, not a rewrite.

### 4.5 SMS fallback (the strategic feature)

- Config `GATEWAY_SMS_NUMBER` delivered via `/api/meta` (new field) so it can change without a release.
- Button: `Linking.openURL('sms:<number>?body=UV')` (platform-specific separator: `&body=` on iOS, `?body=` on Android — wrap in a util and unit-test the string builder).
- This costs the *user* one SMS and reuses the entire existing, tested pipeline (`handle_message`, fuzzy `nlp`, 160-char limit). **No new backend logic.**
- If the farmer already configured crop/stage/skin in the app, the reply is personalised server-side **only if the profile was synced under the same phone number** — see §6.2 for why this couples to identity.

---

## 5. Architecture diagram

```mermaid
flowchart LR
  subgraph Device["Android app (Expo / RN)"]
    UI["Screens: Now, Hours, Field, Profile"]
    DOM["Local domain (TS ports)<br/>classify / burn time / windows"]
    CACHE[("Persisted cache<br/>forecast, meta, profile")]
    LN["Local notification scheduler"]
    BG["Background fetch"]
    UI --> DOM --> CACHE
    BG --> CACHE --> LN
  end
  subgraph Server["Existing FastAPI backend"]
    API["/api/uv/* /api/meta /api/advice"]
    FARM["/api/farmers (+ new /api/devices)"]
    ALR["alerts.check_and_dispatch"]
    GWY["/api/gateway/sms  /webhooks/twilio"]
  end
  UI -- HTTPS --> API
  UI -- HTTPS --> FARM
  ALR -- "FCM push (new channel)" --> Device
  ALR -- "WhatsApp (existing)" --> WA[(Twilio)]
  UI -. "no signal: sms:<gateway>?body=UV" .-> SMSNET[(Cell network)] -.-> GWY
```

---

## 6. Backend changes required

Kept minimal and backward compatible with the PWA.

### 6.1 New / changed endpoints

| Change | Why | Notes |
|---|---|---|
| `POST /api/devices` `{device_id, fcm_token, platform, app_version}` + `DELETE /api/devices/{device_id}` | Register push token | New `Device` model; token rotation = upsert |
| `GET /api/meta` add `gateway_sms_number`, `min_app_version`, `forecast_horizon_h` | Remote config for SMS fallback, forced-upgrade guard | Additive, safe for PWA |
| `GET /api/uv/forecast` ensure ≥ 36 h horizon (today + tomorrow morning) | Offline recompute and next-day notifications | Verify in `uv_provider.py`; Open-Meteo supports it |
| `PUT /api/farmers` accept `device_id` as an alternative key (see §6.2) | Decouple app identity from phone | Phone stays optional for the app |
| `alerts.check_and_dispatch` fan-out to `Device` rows with threshold logic reused | Push channel | Same rise-only rule; batch FCM sends; drop invalid tokens on `UNREGISTERED` |

### 6.2 Identity and security (needs a decision before Phase 2)

Current weakness: `farmers.py` hashes whatever phone is submitted; no verification. For the app we propose:

- **App identity = random `device_id` (UUIDv4) generated on first launch**, stored in SecureStore. Profile and push token are keyed to it. No phone number is required to use the app at all (aligns with the README privacy stance: minimal data).
- **Linking the app profile to the SMS profile** (so SMS replies are personalised) is *optional* and requires **proof of phone ownership**: the app asks the user to send `VINCULAR <code>` by SMS to the gateway (we already receive `from` in `/api/gateway/sms`/Twilio), server matches the code to the `device_id`. This reuses the PULL channel as free OTP and avoids paying for an SMS verification service.
- Until linking exists, **do not** let the app call `/api/farmers` with a typed phone number (same spoofing hole exists in the PWA; flag it for the team independently).
- Rate-limit `/api/devices` and `/api/farmers` by IP/device; the backend has no limiter today.
- Keep `PHONE_HASH_SECRET` handling unchanged; never log tokens.

Decision needed from the team: **link-by-SMS (recommended)** vs. "phone-typed, unverified" (faster, inherits the existing hole).

### 6.3 Location (optional, post-MVP)

`UVProvider`/`CachedUV` is single-location (`LATITUDE/LONGITUDE`). Per-user GPS needs `GET /api/uv/current?lat=&lon=` with a coarse-grid cache key (e.g. round to 0.1°) so many users share upstream calls, and `clearsky.clear_sky_uvi(lat, lon, utc, elevation_m)` already accepts a per-point elevation. **MVP decision: stay single-location (Yachay Tech / Urcuquí) and show it in the UI**; the geographic extension is Phase 4. Do not store user coordinates server-side (current privacy promise: "No se registran ubicaciones").

---

## 7. Mapping to existing code (so nobody re-invents)

| Mobile need | Reuse | Add |
|---|---|---|
| Types | `frontend/src/api.ts` interfaces | extract to `packages/contract` or copy with a CI diff check |
| Fetch + cache | `get<T>()` in `api.ts` (localStorage) | swap storage for AsyncStorage/mmkv, add `fetchedAt` |
| Semáforo UI | `components/Semaphore.tsx` (study palette, hex from `/uv/current.level.hex`) | RN rewrite (no DOM/CSS) |
| Hours | `components/Planner.tsx` | RN bar chart (`react-native-svg`) |
| Profile | `components/Profile.tsx` | RN forms; device-id flow |
| Colours | `LEVELS` in `classification.py` (`#299501 #F7E400 #F95901 #D90011 #6B49C8`) | put in one TS constants file; check contrast (yellow `#F7E400` needs dark text) |

---

## 8. Phased delivery

| Phase | Goal | Deliverables | Exit criteria |
|---|---|---|---|
| **0 — Foundations** (½–1 day) | Skeleton + contract | `mobile/` Expo app, CI job (lint, tsc, jest), `contract-fixtures.json` generated by pytest, TS ports of classify/exposure/planner passing fixtures | CI green; fixtures pass in Python and TS |
| **1 — Read-only MVP** (2–3 days) | Screens 1, 2, 6 online + cached | Now/Hours/About, offline recompute + staleness chip, SMS fallback sheet (#5), APK via EAS | Airplane-mode test: Now screen shows estimated value with age chip; SMS button composes correct body on Android |
| **2 — Personalisation + local alerts** (2 days) | Screens 3, 4; local notifications | Crop/stage/skin, `device_id` identity, local notification scheduler | Notifications fire at forecast transitions in airplane mode; cancelled/rescheduled after sync |
| **3 — Remote push + widget** (2–3 days) | Server push, widget | `/api/devices`, FCM fan-out in `alerts.py`, Android home widget (expo config plugin or small native module) | Rise-only push delivered to opted-in device; invalid token pruned; widget updates ≥ every 30 min |
| **4 — Hardening / extension** | Optional | SMS-code phone linking, per-location UV, iOS pass, Play Store internal track | per decision |

For the Ideatón (delivery Fri 23 Oct) **Phase 1 is the realistic target**; Phase 2 only if time allows. Everything past that is roadmap material for the IEEE document, and should be described as such, not as done.

---

## 9. Quality, safety and honesty requirements

These are product requirements, not nice-to-haves, because users may act on the number outdoors.

1. **Validation flag:** `current.validated` is hard-coded `False` until the team compares against a handheld meter. The app must display the data source and "not yet validated against campus measurements" in About and, compactly, on the Now screen. Do not remove this before validation happens.
2. **Model limitation:** per `ARCHITECTURE.md`, Open-Meteo peaked at 10.45 in 2023-2025 and may under-report peaks vs. Quito ground data. If the `correction` field is present in the response (clear-sky correction in the uncommitted work), show that the value is corrected and by which method.
3. **Estimate labelling:** any value computed on-device from cache is visibly labelled "estimado", with sync age.
4. **Disclaimers:** burn-time and crop advice are educational estimates (README). Crop rules carry `evidence: heuristic`; show that badge, do not present them as agronomic prescriptions.
5. **Accessibility:** colour is never the only signal — always the word (VERDE/AMARILLO/ROJO via `light_es`) and the number; AA contrast on the yellow level; font scaling; screen-reader labels. Colour-blind users are a real fraction of the audience.
6. **Low-end devices:** budget Android (≤2 GB RAM). Avoid heavy animation, keep APK small (Hermes, no unused Expo modules), cold start target < 3 s.
7. **Privacy:** no GPS in MVP, no analytics SDKs, no phone number needed, tokens in SecureStore, no PII in logs. Store listing needs a privacy policy even for internal testing tracks if we go to Play.
8. **Kichwa:** hidden unless `kichwa_enabled`.

---

## 10. Testing strategy

| Layer | What | Tool |
|---|---|---|
| Domain parity | Boundary + forecast fixtures run in both languages | pytest + Jest, shared JSON |
| Offline logic | Interpolation of "now" from hourly cache, stale thresholds, notification schedule diff | Jest (fake timers) |
| API contract | Mobile client vs. a recorded `/api` schema (FastAPI OpenAPI -> types) | `openapi-typescript` in CI |
| UI | Core flows (cold start online, cold start offline, change profile, toggle alert) | Maestro or Detox on an emulator |
| Real device | Airplane-mode run, SMS composer, notification at transition, 2G-throttled network | Manual checklist on 2 physical Android phones (one low-end) |
| Backend additions | `/api/devices`, FCM fan-out rise-only, token pruning | extend `backend/tests/` (51 tests exist) |

---

## 11. Risks and open questions

| # | Risk / question | Impact | Mitigation / owner decision |
|---|---|---|---|
| 1 | Logic duplication (Python ↔ TS) drifts | Wrong colour shown offline = safety issue | Shared fixtures in CI (§4.2); alternative: server publishes thresholds in `/meta` and app consumes them |
| 2 | OS limits background work (Doze, OEM battery killers) | Local notifications/background fetch late or missing | Schedule far ahead locally rather than relying on background wakeups; document per-OEM battery settings |
| 3 | Open-Meteo is a model, not campus measurement | Under-reporting peaks | Validation protocol + show `validated`; surface `correction` |
| 4 | Unverified phone identity | Profile/alert hijack | §6.2 decision; default to `device_id` |
| 5 | Render free tier sleeps (~30–60 s cold start) | First app fetch times out | Client timeout + cached fallback; warm-up before demo; consider a cheap always-on host for the real pilot |
| 6 | SMS fallback requires a working gateway number (Twilio SMS Ecuador is unverified; ESP32+SIM800L is only a proposal) | Fallback button points nowhere | Make the number remote config; hide button when `gateway_sms_number` is empty; do not claim it works until a real number replies |
| 7 | 2G sunset on local carriers (SIM800L is 2G only) | Gateway hardware may not connect | Check with operators before relying on it (already in `ARCHITECTURE.md`) |
| 8 | Forecast horizon in `uv_provider.py` unverified for this use | Offline coverage shorter than assumed | Read provider, extend if < 36 h |
| 9 | Kichwa review pending | Cultural/accuracy risk | Keep flag off |
| 10 | Store distribution (Play review, privacy policy) | Schedule | Ship as sideloaded APK / internal testing for the Ideatón |

Open questions for the team:
1. Is the pilot strictly single-location (campus/Urcuquí) or do we need GPS soon?
2. Link app↔SMS profiles via SMS code, or ship without linking in the MVP?
3. Who owns validation with a handheld UV meter, and can the result land before the demo?
4. APK sideload for judges vs. Play internal testing?

---

## 12. Definition of done (MVP)

- [ ] APK installs on a mid/low-end Android and cold-starts < 3 s.
- [ ] Airplane mode: Now screen renders an estimated, labelled value from cache; Hours renders cached windows.
- [ ] TS domain ports pass the same fixtures as Python in CI (incl. 2.9/3.0/5.95/6.0/7.95/8.0/10.95/11.0).
- [ ] SMS fallback opens the composer with body `UV` to the configured number; hidden if none configured.
- [ ] `validated`, source, and staleness/estimate state are visible; disclaimers present.
- [ ] Kichwa hidden unless `kichwa_enabled`; colour never the only signal.
- [ ] No secrets/tokens in repo or logs; no location or phone data collected in MVP.
- [ ] README gets a "Mobile app" section (build/run/EAS) and `docs/ARCHITECTURE.md` gets the mobile diagram.

---

### Appendix A — Proposed `device` model (Phase 3)

```python
class Device(Base):
    __tablename__ = "devices"
    device_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    fcm_token: Mapped[str] = mapped_column(String(256), index=True)
    platform: Mapped[str] = mapped_column(String(8), default="android")
    alerts: Mapped[bool] = mapped_column(Boolean, default=False)
    alert_threshold: Mapped[str] = mapped_column(String(8), default="red")
    lang: Mapped[str] = mapped_column(String(2), default="es")
    app_version: Mapped[str | None] = mapped_column(String(16), nullable=True)
    phone_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)  # only after SMS linking
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
```

### Appendix B — Notification scheduling rule (pseudo)

```
on forecast sync:
  cancelAll(scheduled by us)
  for each consecutive hour pair (h, h+1) in the next 24 h:
      if rank(light(h+1)) > rank(light(h)) and rank(light(h+1)) >= user.threshold:
          schedule(at = h+1 start - lead(10 min), "UV sube a {light} a las {HH:mm}")
  if red window exists today and starts in the future:
      schedule("Mejor ventana verde: {start}-{end}") at wake-up time (user-configurable, default 06:30)
  cap at 6 notifications/day to avoid fatigue
```

### Appendix C — Implementation status and deviations from this plan

Implemented in `mobile/` (branch `Santiago`): Phase 0 (skeleton, TS ports, shared fixtures in `contract/`), Phase 1 (Now / Hours / About /
SMS fallback, offline estimate with staleness labels) and Phase 2 (My field, Profile, local notification scheduler, background sync task).
Verified with 165 Jest tests, `tsc`, `expo-doctor`, an Android Hermes bundle and screenshots of two screens against the real backend.
**Not verified on a physical Android device**: airplane-mode run, notification delivery, SMS composer, background task, cold start time.

Deviations and findings:

1. **No backend changes were needed or made** (only `backend/tests/gen_contract_fixtures.py`, `test_contract_fixtures.py` and `contract/`).
   The profile is local-only, so `/api/farmers` is not used (this also avoids the unverified-phone problem of section 6.2 for the MVP).
2. **Forecast horizon (risk #8) confirmed short:** `uv_provider.py` requests `forecast_days: 1`, so the cache covers only the current local
   day. The app therefore refuses to estimate from a forecast of another date and falls back to the last reading or to the SMS card.
   Extending to 36 h needs a backend change **and** date-aware consumers (`hora_reply`, the PWA planner and `/uv/forecast` assume one day).
3. **Gateway number** comes from `EXPO_PUBLIC_GATEWAY_SMS_NUMBER`; the app also reads `gateway_sms_number` from `/api/meta` if the backend adds it.
   Without a number the SMS button is hidden, as required by risk #6.
4. **Identity:** a random install UUID in SecureStore, never sent to the server in this MVP (no `/api/devices` yet).
5. Testing library: component tests cover the semáforo only; screens are checked manually (screenshots) because the UI test harness is heavy.
6. Phases 3 (FCM push, widget) and 4 are untouched: they need Firebase credentials and a physical device.
