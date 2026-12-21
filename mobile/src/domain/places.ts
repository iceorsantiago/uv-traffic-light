import { distanceKm } from "./tiles";

/**
 * Yachay Tech campus, from OpenStreetMap (Nominatim "Universidad Yachay Tech", 2026-10-22).
 * Note: the server's reference point (config.py LATITUDE/LONGITUDE = 0.4167, -78.2) is the centre of Urcuqui town, about
 * 3 km away; both fall in the same 0.1-degree UV cell, so the UV value is the same.
 */
export const CAMPUS = { lat: 0.4045, lon: -78.1734, name: "Campus Yachay Tech" } as const;
export const URCUQUI = { lat: 0.4167, lon: -78.2, name: "Urcuquí" } as const;

/** A human name for a GPS position, so the app never shows a bare "my location" next to a place that is not it. */
export function placeLabel(lat: number, lon: number): string {
  if (distanceKm(lat, lon, CAMPUS.lat, CAMPUS.lon) <= 1.5) return `${CAMPUS.name} (GPS)`;
  if (distanceKm(lat, lon, URCUQUI.lat, URCUQUI.lon) <= 2.5) return `${URCUQUI.name} (GPS)`;
  return "Mi ubicación (GPS)";
}
