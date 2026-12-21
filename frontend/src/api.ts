// API client with an offline fallback: the last good response is kept in
// localStorage so the PWA still shows data (flagged as offline) without internet.
const BASE = import.meta.env.VITE_API_URL ?? "";

export interface Level {
  key: string; name: string; name_qu: string; hex: string; who_color: string;
  light: "green" | "yellow" | "red"; light_es: string;
}
export interface Exposure { type: number; description: string; minutes: number | null }
export interface Current {
  uvi: number; time: string; cloud_cover: number | null; source: string; elevation_m: number | null;
  stale: boolean; data_age_min: number; uvi_model?: number | null; correction?: string; validated?: boolean; level: Level; health_advice: string; exposure: Exposure[];
}
export interface Hour { time: string; uvi: number; uvi_clear_sky: number; light: "green" | "yellow" | "red"; hex: string }
export interface Windows { start: string; end: string; light: "green" | "yellow" | "red"; peak_uvi: number }
export interface Forecast { hours: Hour[]; windows: Windows[]; source: string; stale: boolean }
export interface Meta {
  crops: Record<string, string>; stages: Record<string, string>; skin_types: Record<string, string>;
  kichwa_enabled?: boolean;
  location: { lat: number; lon: number; name: string };
}
export interface AgroAdvice {
  crop: string; stage: string; advice: string; crop_note: string | null; evidence: string; review_status?: string; references: string[];
}
export interface Profile {
  crop: string | null; stage: string | null; skin_type: number | null; lang: "es" | "ki";
  alerts: boolean; alert_threshold: "yellow" | "red";
}
export interface AlertEvent { id: number; light: string; uvi: number; message: string; created_at: string }

export interface Result<T> { data: T; offline: boolean }

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem("cache:" + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}

export async function get<T>(path: string): Promise<Result<T>> {
  try {
    const r = await fetch(BASE + path);
    if (!r.ok) throw new Error(String(r.status));
    const data = (await r.json()) as T;
    try { localStorage.setItem("cache:" + path, JSON.stringify(data)); } catch { /* quota */ }
    return { data, offline: false };
  } catch (err) {
    const cached = readCache<T>(path);
    if (cached) return { data: cached, offline: true };
    throw err;
  }
}

export async function send<T>(method: "POST" | "PUT", path: string, body: unknown): Promise<T> {
  const r = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${r.status}`);
  return (await r.json()) as T;
}
