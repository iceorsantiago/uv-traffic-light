import { locateNotice, UPDATED, UPDATE_FAILED } from "../src/domain/notices";
import { CAMPUS, URCUQUI, placeLabel } from "../src/domain/places";
import { distanceKm, metersPerPixel } from "../src/domain/tiles";

describe("place labels", () => {
  it("names the campus when the GPS is on the campus (and not 'Ibarra' or a bare 'my location')", () => {
    expect(placeLabel(CAMPUS.lat, CAMPUS.lon)).toBe("Campus Yachay Tech (GPS)");
    expect(placeLabel(CAMPUS.lat + 0.005, CAMPUS.lon - 0.005)).toBe("Campus Yachay Tech (GPS)"); // ~0.8 km away
  });
  it("names Urcuqui town and falls back to a generic label elsewhere", () => {
    expect(placeLabel(URCUQUI.lat, URCUQUI.lon)).toBe("Urcuquí (GPS)");
    expect(placeLabel(0.3517, -78.1223)).toBe("Mi ubicación (GPS)"); // Ibarra: ~15 km from the campus
  });
  it("keeps the verified campus point about 3 km from the server's town reference point, in the same UV cell", () => {
    expect(distanceKm(CAMPUS.lat, CAMPUS.lon, URCUQUI.lat, URCUQUI.lon)).toBeGreaterThan(2.5);
    expect(distanceKm(CAMPUS.lat, CAMPUS.lon, URCUQUI.lat, URCUQUI.lon)).toBeLessThan(4);
    const cell = (la: number, lo: number) => `${Math.round(la * 10) / 10},${Math.round(lo * 10) / 10}`;
    expect(cell(CAMPUS.lat, CAMPUS.lon)).toBe(cell(URCUQUI.lat, URCUQUI.lon));
  });
});

describe("watermark texts", () => {
  it("says what happened after update and locate", () => {
    expect(UPDATED).toBe("Actualizado");
    expect(UPDATE_FAILED).toMatch(/Sin conexión/);
    expect(locateNotice("ok")).toBe("Reubicado");
    expect(locateNotice("outside")).toMatch(/Fuera de la zona/);
    expect(locateNotice("denied")).toMatch(/permiso/);
    expect(locateNotice("unavailable")).toMatch(/GPS/);
  });
});

describe("map resolution", () => {
  it("halves with each zoom level and shrinks away from the equator", () => {
    expect(metersPerPixel(0, 16)).toBeCloseTo(2.389, 2);
    expect(metersPerPixel(0, 17)).toBeCloseTo(metersPerPixel(0, 16) / 2, 6);
    expect(metersPerPixel(60, 16)).toBeCloseTo(metersPerPixel(0, 16) / 2, 2);
  });
});
