import fs from "node:fs";
import path from "node:path";
import { columnAt, sliderValue, sliderX, SLIDER_MAX, solarGeometry, sunPosition } from "../src/domain/sun";

const fx = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../contract/contract-fixtures.json"), "utf8"));
const at = (iso: string) => Date.parse(iso + ":00Z"); // iso is UTC; Ecuador local = UTC-5

describe("solar geometry parity with the Python backend (S-02)", () => {
  it.each(fx.sun as Record<string, any>[])("$utc", (c) => {
    const g = solarGeometry(c.lat, c.lon, at(c.utc));
    expect(g.elevationDeg).toBeCloseTo(c.elevation_deg, 2);
    expect(g.hourAngleDeg).toBeCloseTo(c.hour_angle_deg, 2);
  });
});

describe("sunPosition follows the device clock (S-01)", () => {
  it("is hidden at night", () => {
    expect(sunPosition(at("2026-10-21T03:00"))).toBeNull(); // 22:00 local
    expect(sunPosition(at("2026-10-21T08:00"))).toBeNull(); // 03:00 local
  });
  it("rises on the east side, peaks near the middle and sets on the west side", () => {
    const morning = sunPosition(at("2026-10-21T12:30"))!; // 07:30 local
    const noon = sunPosition(at("2026-10-21T17:00"))!; // 12:00 local
    const evening = sunPosition(at("2026-10-21T22:30"))!; // 17:30 local
    expect(morning.x).toBeLessThan(noon.x);
    expect(noon.x).toBeLessThan(evening.x);
    expect(noon.y).toBeLessThan(morning.y);
    expect(noon.y).toBeLessThan(evening.y);
    expect(noon.x).toBeGreaterThan(0.4);
    expect(noon.x).toBeLessThan(0.6);
  });
  it("keeps moving minute by minute", () => {
    expect(sunPosition(at("2026-10-21T14:30"))!.x).toBeGreaterThan(sunPosition(at("2026-10-21T14:00"))!.x);
  });
  it("uses the real sunrise: just before 06:00 local on 21 Oct, not a fixed 06:00", () => {
    expect(sunPosition(at("2026-10-21T10:45"))).toBeNull(); // 05:45 local, still dark
    expect(sunPosition(at("2026-10-21T11:05"))).not.toBeNull(); // 06:05 local, sun is up
  });
});

describe("slider mapping", () => {
  it("maps the ends and the middle", () => {
    expect(sliderValue(0, 280)).toBe(0);
    expect(sliderValue(280, 280)).toBe(SLIDER_MAX);
    expect(sliderValue(140, 280)).toBe(7);
  });
  it("clamps touches outside the track", () => {
    expect(sliderValue(-50, 280)).toBe(0);
    expect(sliderValue(900, 280)).toBe(SLIDER_MAX);
  });
  it("rounds to one decimal and survives a zero-width track", () => {
    expect(sliderValue(101, 280)).toBe(5.1);
    expect(sliderValue(10, 0)).toBe(0);
  });
  it("sliderX is the inverse of sliderValue", () => {
    for (const v of [0, 2.5, 7, 9.7, 14]) expect(sliderValue(sliderX(v, 300), 300)).toBeCloseTo(v, 1);
  });
});

describe("columnAt", () => {
  it("picks the column under the touch and clamps at the edges", () => {
    expect(columnAt(0, 300, 15)).toBe(0);
    expect(columnAt(299, 300, 15)).toBe(14);
    expect(columnAt(-20, 300, 15)).toBe(0);
    expect(columnAt(500, 300, 15)).toBe(14);
    expect(columnAt(150, 300, 15)).toBe(7);
  });
  it("respects padding", () => {
    expect(columnAt(10, 320, 10, 20, 0)).toBe(0);
    expect(columnAt(170, 320, 10, 20, 0)).toBe(5);
  });
});
