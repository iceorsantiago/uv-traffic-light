jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("expo-secure-store", () => ({}));
jest.mock("expo-crypto", () => ({}));
jest.mock("../src/notifications/notifications", () => ({ rescheduleNotifications: jest.fn(async () => 0) }));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { syncAll } from "../src/sync";
import { ecuadorClock } from "../src/domain/time";

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
const bad = (status: number) => ({ ok: false, status, json: async () => ({}) }) as Response;
const CURRENT = { uvi: 3, level: { light: "yellow" } };
const FORECAST = { hours: [], windows: [], source: "t", stale: false };

let urls: string[];
function mockFetch(handler: (url: string) => Response) {
  urls = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    urls.push(url.replace("http://10.0.2.2:8000", ""));
    return handler(url);
  }) as unknown as typeof fetch;
}

beforeEach(async () => { await AsyncStorage.clear(); });

describe("syncAll", () => {
  it("asks the server to skip its cache only when the user pressed update", async () => {
    mockFetch((u) => ok(u.includes("forecast") ? FORECAST : u.includes("meta") ? {} : CURRENT));
    await syncAll({ fresh: true, coords: null });
    expect(urls).toEqual(expect.arrayContaining(["/api/uv/current?fresh=1", "/api/uv/forecast?fresh=1", "/api/meta"]));
    await syncAll({ coords: null });
    expect(urls.slice(-3)).toEqual(expect.arrayContaining(["/api/uv/current", "/api/uv/forecast"]));
  });

  it("reads the UV of the GPS position (rounded to 4 decimals) and not the campus", async () => {
    mockFetch((u) => ok(u.includes("forecast") ? FORECAST : u.includes("meta") ? {} : CURRENT));
    const r = await syncAll({ fresh: true, coords: { lat: 0.350012345, lon: -78.122 } });
    expect(urls).toContain("/api/uv/current?fresh=1&lat=0.3500&lon=-78.1220");
    expect(r.ok).toBe(true);
    expect(r.outside).toBeFalsy();
  });

  it("falls back to the campus when the position is outside the service area (422)", async () => {
    mockFetch((u) => (u.includes("lat=") ? bad(422) : ok(u.includes("forecast") ? FORECAST : u.includes("meta") ? {} : CURRENT)));
    const r = await syncAll({ coords: { lat: 37.422, lon: -122.084 } });
    expect(r.outside).toBe(true);
    expect(r.ok).toBe(true);
    expect(urls.some((u) => u.startsWith("/api/uv/current") && !u.includes("lat="))).toBe(true);
  });

  it("uses the saved GPS position for background syncs, and the campus when GPS is off", async () => {
    mockFetch((u) => ok(u.includes("forecast") ? FORECAST : u.includes("meta") ? {} : CURRENT));
    await AsyncStorage.setItem("place", JSON.stringify({ enabled: true, fix: { lat: 0.35, lon: -78.12 } }));
    await syncAll();
    expect(urls).toContain("/api/uv/current?lat=0.3500&lon=-78.1200");
    await AsyncStorage.setItem("place", JSON.stringify({ enabled: false, fix: { lat: 0.35, lon: -78.12 } }));
    await syncAll();
    expect(urls.slice(-3)).toEqual(expect.arrayContaining(["/api/uv/current"]));
  });

  it("reports a network failure without throwing", async () => {
    mockFetch(() => { throw new Error("offline"); });
    const r = await syncAll({ coords: null });
    expect(r.ok).toBe(false);
  });
});

describe("Ecuador clock", () => {
  it("shows the Ecuador wall clock, with seconds on demand", () => {
    const t = Date.UTC(2026, 9, 22, 21, 0, 5); // 16:00:05 in Ecuador (UTC-5)
    expect(ecuadorClock(t)).toBe("16:00");
    expect(ecuadorClock(t, true)).toBe("16:00:05");
  });
});
