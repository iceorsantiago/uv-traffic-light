/**
 * Port of backend/app/domain/classification.py (WHO UV index -> 5 levels -> 3 lights).
 * Checked against contract/contract-fixtures.json: keep both in sync.
 * D-01: the semaforo is RED from UVI 6 (WHO "high"). D-03: colour, word and headline come from LIGHTS only.
 */
export type Light = "green" | "yellow" | "red";

export interface UVLevel {
  key: "low" | "moderate" | "high" | "very_high" | "extreme";
  name: string;
  /** Official WHO colour name */
  whoColor: string;
  hex: string;
  light: Light;
}

export const LEVELS: UVLevel[] = [
  { key: "low", name: "Bajo", whoColor: "green", hex: "#299501", light: "green" },
  { key: "moderate", name: "Moderado", whoColor: "yellow", hex: "#F7E400", light: "yellow" },
  { key: "high", name: "Alto", whoColor: "orange", hex: "#F95901", light: "red" },
  { key: "very_high", name: "Muy alto", whoColor: "red", hex: "#D90011", light: "red" },
  { key: "extreme", name: "Extremo", whoColor: "violet", hex: "#6B49C8", light: "red" },
];

/** One row per colour: the only place for its word, hex and risk headline (D-03, C-03). */
export const LIGHTS: Record<Light, { es: string; hex: string; headline: string }> = {
  green: { es: "VERDE", hex: "#299501", headline: "RIESGO BAJO: puede salir" },
  yellow: { es: "AMARILLO", hex: "#F7B500", headline: "PRECAUCIÓN: use protección" },
  red: { es: "ROJO", hex: "#D90011", headline: "RIESGO ALTO: proteja su piel" },
};
export const LIGHT_ES: Record<Light, string> = { green: LIGHTS.green.es, yellow: LIGHTS.yellow.es, red: LIGHTS.red.es };

export const LIGHT_RANK: Record<Light, number> = { green: 0, yellow: 1, red: 2 };

export function classify(uvi: number): UVLevel {
  if (Number.isNaN(uvi) || uvi < 0) throw new RangeError("UV index cannot be negative");
  // Round to 1 decimal BEFORE thresholding, as the backend does. toFixed uses the exact
  // binary value like Python's round(), so boundary cases (2.95, 10.95...) agree.
  const v = Number(uvi.toFixed(1));
  if (v < 3) return LEVELS[0];
  if (v < 6) return LEVELS[1];
  if (v < 8) return LEVELS[2];
  if (v < 11) return LEVELS[3];
  return LEVELS[4];
}
