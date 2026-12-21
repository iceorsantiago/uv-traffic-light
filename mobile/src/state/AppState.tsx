import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState as RNAppState } from "react-native";
import type { Cached, Current, Forecast, Meta } from "../api/types";
import type { StageKey } from "../domain/advice";
import { resolveNow, type NowState } from "../domain/nowState";
import { DEFAULT_PREFS, type NotifyPrefs } from "../domain/schedule";
import { REFRESH_MIN_INTERVAL_MS } from "../config";
import { locateNotice, UPDATED, UPDATE_FAILED, type LocateResult } from "../domain/notices";
import { cellId } from "../domain/tiles";
import { LocationError, requestFix, watchFix, type Fix } from "../location";
import { ensurePermission, rescheduleNotifications } from "../notifications/notifications";
import { getDeviceId, KEYS, loadCached, loadJson, saveJson } from "../storage";
import { syncAll } from "../sync";

export interface Profile {
  skinType: number | null;
  crop: string | null;
  stage: StageKey | null;
  lang: "es" | "ki";
}
/** off = campus reference point; the others describe the GPS attempt (outside = out of the service area, campus shown). */
export type GpsStatus = "off" | "locating" | "ok" | "denied" | "unavailable" | "outside";
export interface Gps { enabled: boolean; status: GpsStatus; fix: Fix | null }
const GPS_OFF: Gps = { enabled: false, status: "off", fix: null };

/** A short message shown as a fading watermark ("Actualizado", "Reubicado"); a new id re-triggers it. */
export interface Notice { id: number; text: string }

export const DEFAULT_PROFILE: Profile = { skinType: null, crop: null, stage: null, lang: "es" };

interface Ctx {
  hydrated: boolean;
  refreshing: boolean;
  /** true when the last refresh attempt reached the server */
  online: boolean | null;
  current: Cached<Current> | null;
  forecast: Cached<Forecast> | null;
  meta: Cached<Meta> | null;
  now: NowState;
  nowMs: number;
  profile: Profile;
  prefs: NotifyPrefs;
  deviceId: string;
  scheduledCount: number;
  gps: Gps;
  /** Turn the optional GPS on (asks the permission) or off (back to the campus). */
  setGpsEnabled: (on: boolean) => Promise<void>;
  /** Moment the last reading arrived from the server (ms), to show "updated hh:mm:ss". */
  lastSyncAt: number | null;
  /** `kind` makes the app announce the result with a fading watermark (the update and locate buttons). */
  refresh: (force?: boolean, kind?: "update" | "locate") => Promise<void>;
  /** Force a new GPS position (turns GPS on if needed) and re-read the UV for it. */
  locate: () => Promise<void>;
  notice: Notice | null;
  updateProfile: (patch: Partial<Profile>) => void;
  /** Returns false if the user denied the notification permission while enabling. */
  updatePrefs: (patch: Partial<NotifyPrefs>) => Promise<boolean>;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp must be used inside <AppProvider>");
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [current, setCurrent] = useState<Cached<Current> | null>(null);
  const [forecast, setForecast] = useState<Cached<Forecast> | null>(null);
  const [meta, setMeta] = useState<Cached<Meta> | null>(null);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [prefs, setPrefs] = useState<NotifyPrefs>(DEFAULT_PREFS);
  const [deviceId, setDeviceId] = useState("");
  const [scheduledCount, setScheduledCount] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [gps, setGps] = useState<Gps>(GPS_OFF);
  const gpsRef = useRef<Gps>(GPS_OFF);
  gpsRef.current = gps;
  const syncedCell = useRef("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeId = useRef(0);
  const announce = useCallback((text: string) => setNotice({ id: ++noticeId.current, text }), []);
  const lastAttempt = useRef(0);
  const forecastRef = useRef<Cached<Forecast> | null>(null);
  forecastRef.current = forecast;

  const refresh = useCallback(async (force = false, kind?: "update" | "locate") => {
    if (!force && Date.now() - lastAttempt.current < REFRESH_MIN_INTERVAL_MS) return;
    lastAttempt.current = Date.now();
    setRefreshing(true);
    try {
      // GPS (optional): get a position first; if that fails keep the last one so the data still matches the place shown.
      let coords: { lat: number; lon: number } | null = null;
      let locStatus: LocateResult = null;
      const g = gpsRef.current;
      if (g.enabled) {
        try {
          const fix = await requestFix({ precise: kind === "locate" });
          coords = { lat: fix.lat, lon: fix.lon };
          locStatus = "ok";
          setGps((p) => ({ ...p, fix })); // status is decided after the server answers (inside or outside the service area)
          void saveJson(KEYS.place, { enabled: true, fix });
        } catch (e) {
          locStatus = e instanceof LocationError ? e.code : "unavailable";
          setGps((p) => ({ ...p, status: locStatus as "denied" | "unavailable" }));
          coords = g.fix ? { lat: g.fix.lat, lon: g.fix.lon } : null;
        }
      }
      // `force` is the update button: ask the server to skip its own cache too, so the reading is really new.
      const r = await syncAll({ fresh: force, coords });
      if (g.enabled) {
        const final: LocateResult = r.outside ? "outside" : locStatus ?? "ok";
        setGps((p) => (p.enabled ? { ...p, status: final as Gps["status"] } : p));
        locStatus = final;
      }
      if (kind) announce(kind === "locate" ? locateNotice(locStatus) : r.ok ? UPDATED : UPDATE_FAILED);
      // Remember the cell even when it is outside the service area, or every position fix would trigger another refresh.
      syncedCell.current = coords ? cellId(coords.lat, coords.lon) : "";
      setOnline(r.ok);
      if (r.current) setCurrent(r.current);
      if (r.forecast) setForecast(r.forecast);
      if (r.meta) setMeta(r.meta);
      if (r.ok) setScheduledCount(r.scheduled);
    } finally {
      setRefreshing(false);
    }
  }, [announce]);

  // Hydrate from disk first (instant, works offline), then refresh from the network.
  useEffect(() => {
    (async () => {
      const [c, f, m, p, n, id] = await Promise.all([
        loadCached<Current>(KEYS.current),
        loadCached<Forecast>(KEYS.forecast),
        loadCached<Meta>(KEYS.meta),
        loadJson<Profile>(KEYS.profile),
        loadJson<NotifyPrefs>(KEYS.prefs),
        getDeviceId(),
      ]);
      setCurrent(c); setForecast(f); setMeta(m);
      if (p) setProfile({ ...DEFAULT_PROFILE, ...p });
      if (n) setPrefs({ ...DEFAULT_PREFS, ...n });
      const place = await loadJson<{ enabled?: boolean; fix?: Fix | null }>(KEYS.place);
      if (place?.enabled) {
        const restored: Gps = { enabled: true, status: place.fix ? "ok" : "locating", fix: place.fix ?? null };
        gpsRef.current = restored;
        setGps(restored);
      }
      setDeviceId(id);
      setHydrated(true);
      refresh(true);
    })();
  }, [refresh]);

  // Tick so the "Now" state (estimate, ages) stays correct while the app is open.
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30_000);
    const sub = RNAppState.addEventListener("change", (s) => {
      if (s === "active") {
        setNowMs(Date.now());
        refresh();
      }
    });
    return () => { clearInterval(t); sub.remove(); };
  }, [refresh]);

  const setGpsEnabled = useCallback(async (on: boolean) => {
    const next: Gps = on ? { enabled: true, status: "locating", fix: gpsRef.current.fix } : GPS_OFF;
    gpsRef.current = next;
    setGps(next);
    await saveJson(KEYS.place, { enabled: on, fix: on ? next.fix : null });
    await refresh(true, on ? "locate" : "update");
  }, [refresh]);

  const locate = useCallback(async () => {
    if (!gpsRef.current.enabled) {
      const next: Gps = { enabled: true, status: "locating", fix: gpsRef.current.fix };
      gpsRef.current = next;
      setGps(next);
      await saveJson(KEYS.place, { enabled: true, fix: next.fix });
    }
    await refresh(true, "locate");
  }, [refresh]);

  // Foreground tracking while GPS is on: when the phone moves into another 0.1-degree cell, read that cell's UV.
  useEffect(() => {
    if (!gps.enabled || gps.status === "denied") return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    watchFix((fix) => {
      setGps((p) => ({ ...p, fix }));
      void saveJson(KEYS.place, { enabled: true, fix });
      if (cellId(fix.lat, fix.lon) !== syncedCell.current) void refresh(true);
    })
      .then((s) => { if (cancelled) s(); else stop = s; })
      .catch(() => { /* no permission yet or no GPS: the update button asks again */ });
    return () => { cancelled = true; stop?.(); };
  }, [gps.enabled, gps.status === "denied", refresh]);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveJson(KEYS.profile, next);
      return next;
    });
  }, []);

  const updatePrefs = useCallback(async (patch: Partial<NotifyPrefs>) => {
    const next = { ...prefs, ...patch };
    if (patch.enabled && !(await ensurePermission())) {
      return false; // permission denied: keep notifications off
    }
    setPrefs(next);
    await saveJson(KEYS.prefs, next);
    const hours = forecastRef.current?.data.hours ?? [];
    try {
      setScheduledCount(await rescheduleNotifications(hours, next));
    } catch {
      setScheduledCount(0);
    }
    return true;
  }, [prefs]);

  const now = useMemo(() => resolveNow(current, forecast, nowMs), [current, forecast, nowMs]);

  const value: Ctx = {
    hydrated, refreshing, online, current, forecast, meta, now, nowMs, profile, prefs, deviceId,
    scheduledCount, refresh, updateProfile, updatePrefs, gps, setGpsEnabled, locate, notice,
    lastSyncAt: current?.fetchedAt ?? null,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
