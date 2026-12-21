import { buildTileMap, cellId, distanceKm, formatKm, TILE_PX, worldTile } from "../src/domain/tiles";

const YACHAY = { lat: 0.4167, lon: -78.2 };

describe("tile maths", () => {
  it("puts the requested point at the centre of the canvas", () => {
    const m = buildTileMap(YACHAY.lat, YACHAY.lon, 13);
    const p = m.project(YACHAY.lat, YACHAY.lon);
    expect(p.x).toBeCloseTo(m.width / 2, 5);
    expect(p.y).toBeCloseTo(m.height / 2, 5);
  });

  it("covers the whole canvas with tiles and builds valid OSM urls", () => {
    const m = buildTileMap(YACHAY.lat, YACHAY.lon, 13);
    expect(m.tiles.length).toBeGreaterThanOrEqual(9);
    for (const t of m.tiles) expect(t.url).toMatch(/^https:\/\/tile\.openstreetmap\.org\/13\/\d+\/\d+\.png$/);
    expect(Math.min(...m.tiles.map((t) => t.left))).toBeLessThanOrEqual(0);
    expect(Math.max(...m.tiles.map((t) => t.left + TILE_PX))).toBeGreaterThanOrEqual(m.width);
    expect(Math.min(...m.tiles.map((t) => t.top))).toBeLessThanOrEqual(0);
    expect(Math.max(...m.tiles.map((t) => t.top + TILE_PX))).toBeGreaterThanOrEqual(m.height);
  });

  it("matches the known tile of Yachay Tech at zoom 13", () => {
    const t = worldTile(YACHAY.lat, YACHAY.lon, 13);
    expect([Math.floor(t.x), Math.floor(t.y)]).toEqual([2316, 4086]);
  });

  it("places a point north-east of the centre up and to the right", () => {
    const m = buildTileMap(YACHAY.lat, YACHAY.lon, 13);
    const p = m.project(YACHAY.lat + 0.01, YACHAY.lon + 0.01);
    expect(p.x).toBeGreaterThan(m.width / 2);
    expect(p.y).toBeLessThan(m.height / 2);
  });

  it("measures distances and snaps to the server's 0.1-degree cells", () => {
    expect(distanceKm(0, 0, 0, 1)).toBeCloseTo(111.2, 0);
    expect(distanceKm(YACHAY.lat, YACHAY.lon, YACHAY.lat, YACHAY.lon)).toBe(0);
    expect(cellId(0.4167, -78.2)).toBe(cellId(0.44, -78.16));
    expect(cellId(0.4167, -78.2)).not.toBe(cellId(0.56, -78.2));
    expect(formatKm(0.4)).toBe("menos de 1 km");
    expect(formatKm(3.26)).toBe("3.3 km");
    expect(formatKm(87.4)).toBe("87 km");
  });
});
