import { getJson } from "./api/client";
import type { Current, Forecast, Meta } from "./api/types";
import { DEFAULT_PREFS, type NotifyPrefs } from "./domain/schedule";
import { rescheduleNotifications } from "./notifications/notifications";
import { ApiError } from "./api/client";
import { KEYS, loadJson, saveCached } from "./storage";

export interface SyncResult {
  ok: boolean;
  current?: { data: Current; fetchedAt: number };
  forecast?: { data: Forecast; fetchedAt: number };
  meta?: { data: Meta; fetchedAt: number };
  scheduled: number;
  /** The GPS position is outside the service area, so the campus reading was used instead. */
  outside?: boolean;
}

export interface SyncOptions {
  /** Ask the server to skip its cache (the "update" button). */
  fresh?: boolean;
  /** Position to read the UV for. undefined = the last saved GPS position if GPS is on, null = the campus. */
  coords?: { lat: number; lon: number } | null;
}

async function savedCoords(): Promise<{ lat: number; lon: number } | null> {
  const place = await loadJson<{ enabled?: boolean; fix?: { lat: number; lon: number } | null }>(KEYS.place);
  return place?.enabled && place.fix ? { lat: place.fix.lat, lon: place.fix.lon } : null;
}

const qs = (o: Record<string, string | number | undefined>) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
  return p.length ? `?${p.join("&")}` : "";
};

/**
 * Fetch everything, persist it, and rebuild the local notification schedule.
 * Shared by the foreground refresh and the background task, so it must not touch React state.
 * Partial success is fine: whatever arrived is cached, the rest keeps its previous cache.
 */
export async function syncAll(opts: SyncOptions = {}): Promise<SyncResult> {
  let coords = opts.coords === undefined ? await savedCoords() : opts.coords;
  const fetchUv = (c: typeof coords) => {
    const q = qs({ fresh: opts.fresh ? 1 : undefined, lat: c ? c.lat.toFixed(4) : undefined, lon: c ? c.lon.toFixed(4) : undefined });
    return Promise.allSettled([getJson<Current>(`/api/uv/current${q}`), getJson<Forecast>(`/api/uv/forecast${q}`)]);
  };
  let [cur, fc] = await fetchUv(coords);
  let outside = false;
  // 422 = coordinates outside mainland Ecuador: show the campus instead of failing.
  if (coords && [cur, fc].some((r) => r.status === "rejected" && r.reason instanceof ApiError && r.reason.status === 422)) {
    outside = true;
    coords = null;
    [cur, fc] = await fetchUv(null);
  }
  const meta = (await Promise.allSettled([getJson<Meta>("/api/meta")]))[0];
  const now = Date.now();
  const out: SyncResult = { ok: false, scheduled: 0, outside };

  if (cur.status === "fulfilled") {
    out.current = { data: cur.value, fetchedAt: now };
    await saveCached(KEYS.current, cur.value, now);
  }
  if (fc.status === "fulfilled") {
    out.forecast = { data: fc.value, fetchedAt: now };
    await saveCached(KEYS.forecast, fc.value, now);
    const prefs = (await loadJson<NotifyPrefs>(KEYS.prefs)) ?? DEFAULT_PREFS;
    try {
      out.scheduled = await rescheduleNotifications(fc.value.hours, prefs);
    } catch {
      /* notifications unavailable (e.g. Expo Go on some platforms): data sync still succeeded */
    }
  }
  if (meta.status === "fulfilled") {
    out.meta = { data: meta.value, fetchedAt: now };
    await saveCached(KEYS.meta, meta.value, now);
  }
  out.ok = cur.status === "fulfilled" || fc.status === "fulfilled";
  return out;
}
