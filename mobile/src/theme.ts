import type { Light } from "./domain/classification";

/**
 * Wine theme modelled on the Compufest hackathon site (warm light surfaces, saturated hero, Inter + Anton).
 * Brand colour is wine; the traffic-light colours below stay pure so the brand is never mistaken for an alert.
 */
export const WINE = {
  950: "#2B0A16", 900: "#4A0F25", 800: "#661534", 700: "#7F1D43", 600: "#9A2A56",
  500: "#B8426F", 300: "#E3A3BC", 100: "#F6E6EC", 50: "#FBF4F6",
} as const;
export const GOLD = "#F5B335";

/** Bars, dots and chips on light surfaces. */
export const LIGHT_BAR: Record<Light, string> = { green: "#299501", yellow: "#F7B500", red: "#D90011" };
/** Lit lamps on the dark traffic-light housing. */
export const LAMP_ON: Record<Light, string> = { green: "#4ADE2A", yellow: "#FFD21F", red: "#FF4D4D" };
/** Words on dark backgrounds (same hues, brighter). */
export const LIGHT_TEXT_ON_DARK = LAMP_ON;

export interface Palette {
  bg: string; card: string; text: string; muted: string; line: string; brand: string; soft: string;
  warnBg: string; warnText: string; onBrand: string;
}

/** Light-only, like the reference site. */
const palette: Palette = {
  bg: "#F6F0F2", card: "#FFFFFF", text: "#1F0F17", muted: "#6B5560", line: "#EAD9E0", brand: WINE[700], soft: WINE[50],
  warnBg: "#FFF3C4", warnText: "#5C4400", onBrand: "#FFFFFF",
};
export const usePalette = (): Palette => palette;

/** Font family names registered in the root layout (bundled with the app, so they work offline). */
export const FONT = {
  regular: "Inter_400Regular",
  semi: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  black: "Inter_900Black",
  display: "Anton_400Regular",
} as const;
