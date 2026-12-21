/**
 * Port of backend/app/domain/exposure.py: minutes until sunburn risk for unprotected skin.
 * time = MED / (UVI * 0.025 W/m2). Educational estimate, NOT medical advice.
 */
export const MED_J_M2: Record<number, number> = { 1: 200, 2: 250, 3: 350, 4: 450, 5: 600, 6: 1000 };
const IRRADIANCE_PER_UVI = 0.025; // W/m2

/** UI wording (accented). The backend's SMS strings are ASCII-only and are not reused here. */
export const SKIN_TYPES_ES: Record<number, string> = {
  1: "Muy clara (siempre se quema)",
  2: "Clara (se quema fácilmente)",
  3: "Media (a veces se quema)",
  4: "Morena clara (rara vez se quema)",
  5: "Morena (se quema poco, pero necesita protección)",
  6: "Oscura (se quema más lento, pero necesita protección)",
};

export function minutesToBurn(uvi: number, skinType: number): number | null {
  const med = MED_J_M2[skinType];
  if (med === undefined) throw new RangeError("skin type must be 1..6");
  if (uvi < 1) return null;
  const seconds = med / (uvi * IRRADIANCE_PER_UVI);
  return Math.max(1, Math.floor(seconds / 60));
}
