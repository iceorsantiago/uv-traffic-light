import type { Cached, Current, Forecast } from "../src/api/types";
import { estimateNow } from "../src/domain/nowEstimate";
import { ageLabel, resolveNow } from "../src/domain/nowState";
import { buildSmsUrl, sanitizeNumber } from "../src/domain/smsLink";
import { DEFAULT_PREFS, MAX_PER_DAY, planNotifications } from "../src/domain/schedule";
import { ecuadorLocalIso, ecuadorLocalToMs } from "../src/domain/time";

const CURVE = [0, 0, 0, 0, 0, 0, 0, 0.45, 2.2, 4.5, 7.15, 9.05, 9.7, 8.75, 4.5, 1.95, 2.5, 1.7, 0.35, 0, 0, 0, 0, 0];
const hours = CURVE.map((uvi, h) => ({ time: `2026-10-20T${String(h).padStart(2, "0")}:00`, uvi }));
/** Epoch ms for an Ecuador-local wall-clock time on 2026-10-20 */
const at = (hhmm: string, day = "2026-10-20") => ecuadorLocalToMs(`${day}T${hhmm}`);

const forecast = (fetchedAt: number): Cached<Forecast> => ({
  fetchedAt,
  data: {
    hours: hours.map((h) => ({ ...h, uvi_clear_sky: h.uvi, light: "green", hex: "#000" })),
    windows: [], source: "test", stale: false,
  },
});
const current = (uvi: number, fetchedAt: number, stale = false): Cached<Current> => ({
  fetchedAt,
  data: {
    uvi, time: "2026-10-20T10:00", cloud_cover: 0, source: "test", elevation_m: 2297, stale, data_age_min: 0,
    level: { key: "high", name: "Alto", hex: "#F95901", who_color: "orange", light: "yellow", light_es: "AMARILLO" },
    health_advice: "", exposure: [],
  },
});

describe("time", () => {
  it("converts between epoch and Ecuador local time (UTC-5, ignoring the phone timezone)", () => {
    expect(ecuadorLocalIso(Date.UTC(2026, 9, 20, 15, 30))).toBe("2026-10-20T10:30");
    expect(ecuadorLocalToMs("2026-10-20T10:30")).toBe(Date.UTC(2026, 9, 20, 15, 30));
  });
  it("handles the day boundary", () => {
    expect(ecuadorLocalIso(Date.UTC(2026, 9, 21, 3, 0))).toBe("2026-10-20T22:00");
  });
});

describe("estimateNow", () => {
  it("returns the exact value on the hour", () => expect(estimateNow(hours, at("12:00"))).toBe(9.7));
  it("interpolates between hours", () => expect(estimateNow(hours, at("12:30"))).toBe(9.23)); // (9.7+8.75)/2 = 9.225
  it("returns null when the cache is from another day", () => {
    expect(estimateNow(hours, at("12:00", "2026-10-21"))).toBeNull();
  });
  it("uses the hour value when the next hour is missing", () => {
    expect(estimateNow([hours[12]], at("12:40"))).toBe(9.7);
  });
});

describe("resolveNow state machine", () => {
  const now = at("12:30");
  it("live when the server reading is fresh", () => {
    expect(resolveNow(current(9.4, now - 5 * 60_000), null, now)).toMatchObject({ kind: "live", uvi: 9.4, ageMin: 5 });
  });
  it("propagates the server stale flag", () => {
    expect(resolveNow(current(9.4, now - 2 * 60_000, true), null, now)).toMatchObject({ kind: "live", serverStale: true });
  });
  it("estimated from the cached forecast when the reading is old", () => {
    const s = resolveNow(current(9.4, now - 3 * 3_600_000), forecast(now - 3 * 3_600_000), now);
    expect(s).toMatchObject({ kind: "estimated", uvi: 9.23, ageMin: 180 });
  });
  it("cached (labelled) when no forecast but the reading is under an hour old", () => {
    expect(resolveNow(current(9.4, now - 40 * 60_000), null, now)).toMatchObject({ kind: "cached", ageMin: 40 });
  });
  it("unavailable when nothing is trustworthy: no number is invented", () => {
    expect(resolveNow(null, null, now)).toEqual({ kind: "unavailable" });
    expect(resolveNow(current(9.4, now - 5 * 3_600_000), null, now)).toEqual({ kind: "unavailable" });
  });
  it("a forecast from yesterday does not produce an estimate", () => {
    const old = at("12:00", "2026-10-19");
    const yesterday = forecast(old);
    yesterday.data.hours = yesterday.data.hours.map((h) => ({ ...h, time: h.time.replace("2026-10-20", "2026-10-19") }));
    expect(resolveNow(null, yesterday, now)).toEqual({ kind: "unavailable" });
  });
});

describe("ageLabel", () => {
  it.each([[0, "ahora"], [7, "hace 7 min"], [125, "hace 2 h"], [3000, "hace 2 d"]])("%i min -> %s", (m, s) => {
    expect(ageLabel(m)).toBe(s);
  });
});

describe("planNotifications", () => {
  const prefs = { ...DEFAULT_PREFS, enabled: true };
  it("is empty when disabled", () => {
    expect(planNotifications(hours, at("05:00"), { ...prefs, enabled: false })).toEqual([]);
  });
  it("red threshold: one rise notification 10 min before 10:00 (UV 7.15 is red since D-01), plus the morning summary", () => {
    const plan = planNotifications(hours, at("05:00"), prefs);
    const rise = plan.filter((p) => p.kind === "rise");
    expect(rise).toHaveLength(1);
    expect(rise[0].atMs).toBe(at("09:50"));
    expect(rise[0].title).toContain("ROJO");
    expect(plan.find((p) => p.kind === "summary")?.atMs).toBe(at("06:30"));
  });
  it("yellow threshold also notifies the rise to yellow", () => {
    const rise = planNotifications(hours, at("05:00"), { ...prefs, threshold: "yellow" }).filter((p) => p.kind === "rise");
    expect(rise.map((r) => r.title)).toEqual(["UV sube a AMARILLO", "UV sube a ROJO"]);
  });
  it("never schedules notifications in the past", () => {
    const plan = planNotifications(hours, at("11:30"), prefs);
    expect(plan.every((p) => p.atMs > at("11:30"))).toBe(true);
    expect(plan).toEqual([]);
  });
  it("respects the daily cap", () => {
    const zigzag = Array.from({ length: 24 }, (_, h) => ({ time: `2026-10-20T${String(h).padStart(2, "0")}:00`, uvi: h % 2 ? 9 : 1 }));
    expect(planNotifications(zigzag, at("00:05"), prefs).length).toBeLessThanOrEqual(MAX_PER_DAY);
  });
});

describe("SMS fallback link", () => {
  it("android uses ?body=, iOS uses &body=", () => {
    expect(buildSmsUrl("+593 99 123 4567", "android")).toBe("sms:+593991234567?body=UV");
    expect(buildSmsUrl("+593 99 123 4567", "ios")).toBe("sms:+593991234567&body=UV");
  });
  it("returns null (button hidden) when no number is configured", () => {
    expect(buildSmsUrl("", "android")).toBeNull();
    expect(buildSmsUrl("  ", "ios")).toBeNull();
    expect(buildSmsUrl("12", "android")).toBeNull();
  });
  it("sanitizes the number", () => {
    expect(sanitizeNumber("(099) 123-4567")).toBe("0991234567");
  });
});
