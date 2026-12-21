// API contract. Mirrors frontend/src/api.ts (the shared contract); do not fork it silently.
export type Light = "green" | "yellow" | "red";

export interface Level {
  key: string; name: string; name_qu?: string; hex: string; who_color: string; light: Light; light_es: string;
}
export interface Exposure { type: number; description: string; minutes: number | null }
export interface Current {
  uvi: number; time: string; cloud_cover: number | null; source: string; elevation_m: number | null;
  stale: boolean; data_age_min: number; uvi_model?: number | null; correction?: string; validated?: boolean;
  /** Server time of the upstream reading (ISO, UTC) and the 0.1-degree cell it describes. */
  fetched_at?: string; cell?: { lat: number; lon: number };
  level: Level; health_advice: string; exposure: Exposure[];
}
export interface Hour { time: string; uvi: number; uvi_clear_sky: number; light: Light; hex: string }
export interface ServerWindow { start: string; end: string; light: Light; peak_uvi: number }
export interface Forecast { hours: Hour[]; windows: ServerWindow[]; source: string; stale: boolean; correction?: string }
export interface Meta {
  crops: Record<string, string>; stages: Record<string, string>; skin_types: Record<string, string>;
  kichwa_enabled?: boolean; gateway_sms_number?: string;
  location: { lat: number; lon: number; name: string };
}

/** A cached API response with the moment it was fetched (needed for honest age labels). */
export interface Cached<T> { data: T; fetchedAt: number }
