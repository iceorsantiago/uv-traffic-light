/**
 * State machine for the "Now" screen (MOBILE_APP_PLAN.md 4.3). Safety rule: never show a
 * UV number without saying how it was obtained and how old it is.
 *
 *   live         server reading fetched recently
 *   estimated    no recent reading; computed on-device from the cached hourly forecast
 *   cached       no usable forecast; last server reading, shown with its age
 *   unavailable  nothing trustworthy -> show the SMS fallback, no number
 */
import type { Cached, Current, Forecast } from "../api/types";
import { minutesBetween } from "./time";
import { estimateNow } from "./nowEstimate";

export const LIVE_MAX_AGE_MIN = 15;
export const CACHED_MAX_AGE_MIN = 60;

export type NowState =
  | { kind: "live"; uvi: number; ageMin: number; serverStale: boolean }
  | { kind: "estimated"; uvi: number; ageMin: number }
  | { kind: "cached"; uvi: number; ageMin: number }
  | { kind: "unavailable" };

export function resolveNow(
  current: Cached<Current> | null,
  forecast: Cached<Forecast> | null,
  nowMs: number,
): NowState {
  const curAge = current ? minutesBetween(current.fetchedAt, nowMs) : Infinity;
  if (current && curAge <= LIVE_MAX_AGE_MIN) {
    return { kind: "live", uvi: current.data.uvi, ageMin: curAge, serverStale: current.data.stale };
  }
  if (forecast) {
    const est = estimateNow(forecast.data.hours, nowMs);
    if (est !== null) {
      return { kind: "estimated", uvi: est, ageMin: minutesBetween(forecast.fetchedAt, nowMs) };
    }
  }
  if (current && curAge <= CACHED_MAX_AGE_MIN) {
    return { kind: "cached", uvi: current.data.uvi, ageMin: curAge };
  }
  return { kind: "unavailable" };
}

export function ageLabel(min: number): string {
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}
