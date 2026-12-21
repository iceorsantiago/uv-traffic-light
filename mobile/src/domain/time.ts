/**
 * The backend serves local time for America/Guayaquil, which is UTC-5 all year (no DST).
 * Forecast timestamps are naive local ISO strings, so all comparisons use this fixed offset
 * instead of the phone's timezone (a phone with a wrong clock/zone must not shift the UV curve).
 */
export const ECUADOR_UTC_OFFSET_MIN = -300;
const MIN = 60_000;

/** "YYYY-MM-DDTHH:mm" in Ecuador local time for an epoch-ms instant. */
export function ecuadorLocalIso(nowMs: number): string {
  return new Date(nowMs + ECUADOR_UTC_OFFSET_MIN * MIN).toISOString().slice(0, 16);
}

/** "HH:mm" (or "HH:mm:ss") on the Ecuador clock for an epoch-ms instant. */
export function ecuadorClock(nowMs: number, seconds = false): string {
  return new Date(nowMs + ECUADOR_UTC_OFFSET_MIN * MIN).toISOString().slice(11, seconds ? 19 : 16);
}

/** Epoch ms for a naive Ecuador-local ISO string ("YYYY-MM-DDTHH:mm"). */
export function ecuadorLocalToMs(local: string): number {
  const y = Number(local.slice(0, 4));
  const mo = Number(local.slice(5, 7)) - 1;
  const d = Number(local.slice(8, 10));
  const h = Number(local.slice(11, 13));
  const mi = Number(local.slice(14, 16) || "0");
  return Date.UTC(y, mo, d, h, mi) - ECUADOR_UTC_OFFSET_MIN * MIN;
}

export const minutesBetween = (fromMs: number, toMs: number) => Math.max(0, Math.round((toMs - fromMs) / MIN));
