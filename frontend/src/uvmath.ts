/**
 * Client-side copy of the WHO classification, burn-time formula, health advice and solar geometry.
 * The real readings always come from the API; this copy exists so the interactive "Explora" slider and
 * the hero sun respond instantly and offline.
 *
 * It mirrors backend/app/domain/{classification,exposure,advice,clearsky}.py and is CHECKED against them:
 * `npm test` compares every function here with contract/contract-fixtures.json, which is generated from
 * the Python code. If a threshold or colour changes in one place only, a test fails (C-04).
 *
 * Decision D-01: the semaforo is RED from UVI 6 (WHO "high"). D-03: colour, word and headline come from the
 * single LIGHTS table below.
 */
export type Light = "green" | "yellow" | "red";

export interface Lvl { key: string; name: string; hex: string; light: Light }

/** The 5-level WHO bar (D-02). Its hexes are the official ones and differ from the 3 semaforo colours on purpose. */
export const LEVELS: Lvl[] = [
  { key: "low", name: "Bajo", hex: "#299501", light: "green" },
  { key: "moderate", name: "Moderado", hex: "#F7E400", light: "yellow" },
  { key: "high", name: "Alto", hex: "#F95901", light: "red" },
  { key: "very_high", name: "Muy alto", hex: "#D90011", light: "red" },
  { key: "extreme", name: "Extremo", hex: "#6B49C8", light: "red" },
];

/** One row per colour: the ONLY place for its word, hex and risk headline (D-03). */
export const LIGHTS: Record<Light, { es: string; hex: string; headline: string }> = {
  green: { es: "VERDE", hex: "#299501", headline: "RIESGO BAJO: puede salir" },
  yellow: { es: "AMARILLO", hex: "#F7B500", headline: "PRECAUCIÓN: use protección" },
  red: { es: "ROJO", hex: "#D90011", headline: "RIESGO ALTO: proteja su piel" },
};
export const LIGHT_ES: Record<Light, string> = { green: LIGHTS.green.es, yellow: LIGHTS.yellow.es, red: LIGHTS.red.es };
export const LIGHT_HEX: Record<Light, string> = { green: LIGHTS.green.hex, yellow: LIGHTS.yellow.hex, red: LIGHTS.red.hex };

export function classify(uvi: number): Lvl {
  const v = Number(uvi.toFixed(1)); // round to 1 decimal BEFORE thresholding, as the backend does
  if (v < 3) return LEVELS[0];
  if (v < 6) return LEVELS[1];
  if (v < 8) return LEVELS[2];
  if (v < 11) return LEVELS[3];
  return LEVELS[4];
}

const HEALTH: Record<string, string> = {
  low: "Sin protección necesaria para la mayoría. Use lentes si hay mucho brillo.",
  moderate: "Busque sombra al mediodía. Use sombrero, lentes y protector FPS 30+.",
  high: "Reduzca el sol al mediodía. Sombrero, lentes, camisa y protector FPS 30+ cada 2 h.",
  very_high: "Evite el sol de 10:00 a 16:00. Protección total: sombrero, lentes, manga larga, FPS 50+.",
  extreme: "Evite estar al aire libre de 10:00 a 16:00. Protección máxima y busque sombra siempre.",
};
export const healthAdvice = (uvi: number) => HEALTH[classify(uvi).key];
/** First sentence of the advice: the one-line action shown on the phone home screen. */
export const actionLine = (uvi: number) => healthAdvice(uvi).split(". ")[0].replace(/\.$/, "") + ".";

const MED: Record<number, number> = { 1: 200, 2: 250, 3: 350, 4: 450, 5: 600, 6: 1000 };
export function minutesToBurn(uvi: number, skin: number): number | null {
  if (uvi < 1) return null;
  return Math.max(1, Math.floor(MED[skin] / (uvi * 0.025) / 60));
}

// ---------- sun position (S-01, S-02) ----------
export const CAMPUS = { lat: 0.4167, lon: -78.2 };
/** America/Guayaquil is UTC-5 all year (no DST). */
export const ECUADOR_UTC_OFFSET_H = -5;

/** NOAA low-precision solar position; same formula as backend/app/domain/clearsky.py `solar_geometry`. */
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
  const mu = Math.max(-1, Math.min(1,
    Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos((haDeg * Math.PI) / 180)));
  return { elevationDeg: 90 - (Math.acos(mu) * 180) / Math.PI, hourAngleDeg: haDeg };
}

/**
 * Where the sun is in the hero scene right now (fractions 0..1 of the scene), from the DEVICE clock,
 * latitude and date. Null when the sun is below the horizon.
 * x runs east to west with the hour angle; height follows the real elevation.
 */
export function sunPosition(nowMs: number, lat = CAMPUS.lat, lon = CAMPUS.lon): { x: number; y: number; t: number; elevationDeg: number } | null {
  const { elevationDeg, hourAngleDeg } = solarGeometry(lat, lon, nowMs);
  if (elevationDeg <= 0) return null;
  const t = Math.min(1, Math.max(0, (hourAngleDeg + 90) / 180));
  return { t, x: 0.08 + 0.84 * t, y: 0.66 - 0.56 * Math.sin((elevationDeg * Math.PI) / 180), elevationDeg };
}
