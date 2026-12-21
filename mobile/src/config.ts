/**
 * Build-time configuration (set in .env or EAS secrets; EXPO_PUBLIC_* values are bundled into the
 * app, so never put secrets here).
 *
 *   EXPO_PUBLIC_API_URL            Base URL of the FastAPI backend (no trailing slash).
 *                                  10.0.2.2 is the Android emulator's alias for the host machine;
 *                                  a real phone needs the LAN IP or the deployed URL.
 *   EXPO_PUBLIC_GATEWAY_SMS_NUMBER Number of the SMS gateway for the no-signal fallback. Leave
 *                                  empty to hide the fallback button (nothing answers yet).
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8000").replace(/\/+$/, "");
export const GATEWAY_SMS_NUMBER = process.env.EXPO_PUBLIC_GATEWAY_SMS_NUMBER ?? "";

/** Render's free tier needs 30-60 s to wake up; after this we fall back to the cache. */
export const FETCH_TIMEOUT_MS = 25_000;

export const REFRESH_MIN_INTERVAL_MS = 2 * 60_000;
export const APP_VERSION = "0.1.0";
