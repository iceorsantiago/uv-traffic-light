/** Pure helpers for the animated hero and the "Explora" slider (unit-tested, no React). */

export const SLIDER_MAX = 14;

/** Touch x (px, relative to the track) -> UV value, rounded to 0.1 and clamped to 0..14. */
export function sliderValue(x: number, width: number): number {
  if (width <= 0) return 0;
  const v = (Math.min(Math.max(x, 0), width) / width) * SLIDER_MAX;
  return Math.round(v * 10) / 10;
}

/** UV value -> thumb x (px). Inverse of sliderValue. */
export function sliderX(value: number, width: number): number {
  return (Math.min(Math.max(value, 0), SLIDER_MAX) / SLIDER_MAX) * width;
}

/** Hour column under a touch x for a chart of `count` equal columns inside [padLeft, width-padRight]. */
export function columnAt(x: number, width: number, count: number, padLeft = 0, padRight = 0): number {
  const inner = width - padLeft - padRight;
  if (inner <= 0 || count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor(((x - padLeft) / inner) * count)));
}

// ---------- real solar position (S-01, S-02): same formula as backend/app/domain/clearsky.py ----------
export const CAMPUS = { lat: 0.4167, lon: -78.2 };

/** NOAA low-precision solar position. Checked against the Python implementation through the shared fixtures. */
export function solarGeometry(lat: number, lon: number, utcMs: number): { elevationDeg: number; hourAngleDeg: number } {
  const d = new Date(utcMs);
  const doy = Math.floor((utcMs - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86_400_000) + 1;
  const fracHour = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const g = ((2 * Math.PI) / 365) * (doy - 1 + (fracHour - 12) / 24);
  const eqtime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g)
    + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const trueSolarMin = fracHour * 60 + eqtime + 4 * lon;
  const haDeg = ((((trueSolarMin / 4 - 180) + 180) % 360) + 360) % 360 - 180;
  const latR = (lat * Math.PI) / 180;
  const mu = Math.max(-1, Math.min(1, Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos((haDeg * Math.PI) / 180)));
  return { elevationDeg: 90 - (Math.acos(mu) * 180) / Math.PI, hourAngleDeg: haDeg };
}

/** Sun place in the hero scene from the DEVICE clock (fractions 0..1); null when it is below the horizon. */
export function sunPosition(nowMs: number, lat = CAMPUS.lat, lon = CAMPUS.lon): { x: number; y: number; t: number; elevationDeg: number } | null {
  const { elevationDeg, hourAngleDeg } = solarGeometry(lat, lon, nowMs);
  if (elevationDeg <= 0) return null;
  const t = Math.min(1, Math.max(0, (hourAngleDeg + 90) / 180));
  return { t, x: 0.08 + 0.84 * t, y: 0.66 - 0.56 * Math.sin((elevationDeg * Math.PI) / 180), elevationDeg };
}
