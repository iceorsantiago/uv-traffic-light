import type { HourPoint } from "./planner";
import { ecuadorLocalIso, ecuadorLocalToMs } from "./time";

/**
 * Estimate the UV index right now from a cached hourly forecast by linear interpolation
 * between the current and next hour. Returns null when the cache does not cover the
 * current hour (e.g. cached yesterday): the caller must then NOT show a number.
 */
export function estimateNow(hours: HourPoint[], nowMs: number): number | null {
  const local = ecuadorLocalIso(nowMs); // YYYY-MM-DDTHH:mm
  const hourKey = `${local.slice(0, 13)}:00`;
  const i = hours.findIndex((h) => h.time === hourKey);
  if (i < 0) return null;
  const minutes = Number(local.slice(14, 16));
  const cur = hours[i];
  const next = hours[i + 1];
  const isNextHour = next && ecuadorLocalToMs(next.time) - ecuadorLocalToMs(cur.time) === 3_600_000;
  if (!isNextHour || minutes === 0) return round2(cur.uvi);
  const t = minutes / 60;
  return round2(cur.uvi + (next.uvi - cur.uvi) * t);
}

const round2 = (v: number) => Math.round(v * 100) / 100;
