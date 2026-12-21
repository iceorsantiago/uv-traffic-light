/**
 * Optional GPS (foreground only). The user opts in; coordinates are used to ask the server for the UV of the 0.1-degree
 * cell where they are (about 11 km), are kept only on this phone, and are never tracked in the background.
 */
import * as Location from "expo-location";

export interface Fix {
  lat: number; lon: number; accuracy: number | null; at: number;
  /** m/s and degrees when the device reports them */
  speed?: number | null; heading?: number | null;
}
export type LocationErrorCode = "denied" | "unavailable";

export class LocationError extends Error {
  constructor(readonly code: LocationErrorCode) {
    super(code);
  }
}

const toFix = (p: Location.LocationObject): Fix => ({
  lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy ?? null, at: p.timestamp,
  speed: p.coords.speed ?? null, heading: p.coords.heading ?? null,
});

/**
 * Ask for the permission if needed and return the current position.
 * `precise` (the locate button) uses the GPS chip instead of the cheaper network position, which can be stale or
 * coarse, and does not accept a cached position.
 */
export async function requestFix(opts: { precise?: boolean } = {}): Promise<Fix> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== "granted") throw new LocationError("denied");
  if (!(await Location.hasServicesEnabledAsync())) throw new LocationError("unavailable");
  const precise = opts.precise === true;
  // A plain update must not wait for the GPS chip: a position from the last few minutes is good enough for an ~11 km cell.
  if (!precise) {
    const recent = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }).catch(() => null);
    if (recent) return toFix(recent);
  }
  try {
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), precise ? 20_000 : 12_000));
    const position = Location.getCurrentPositionAsync({ accuracy: precise ? Location.Accuracy.High : Location.Accuracy.Balanced });
    return toFix(await Promise.race([position, timeout]));
  } catch {
    const last = await Location.getLastKnownPositionAsync().catch(() => null);
    if (last) return toFix(last);
    throw new LocationError("unavailable");
  }
}

/** Foreground tracking for the UV cell: a callback when the phone has moved about a kilometre. */
export async function watchFix(onFix: (f: Fix) => void): Promise<() => void> {
  const sub = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.Balanced, distanceInterval: 1000, timeInterval: 60_000 },
    (p) => onFix(toFix(p)),
  );
  return () => sub.remove();
}

/** Real-time tracking for the live map: every few metres or second, high accuracy. Stop it when the screen closes. */
export async function watchLive(onFix: (f: Fix) => void): Promise<() => void> {
  const sub = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, distanceInterval: 3, timeInterval: 1000 },
    (p) => onFix(toFix(p)),
  );
  return () => sub.remove();
}
