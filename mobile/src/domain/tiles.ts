/**
 * Minimal slippy-map maths for an OpenStreetMap tile grid (no map SDK, no API key, no extra native module).
 * The grid is `cols x rows` tiles of 256 px with the requested point at the exact centre of the canvas.
 */
export const TILE_PX = 256;
export const OSM_ATTRIBUTION = "© OpenStreetMap";

export interface Tile { key: string; url: string; left: number; top: number }
export interface TileMap {
  width: number; height: number; tiles: Tile[];
  /** Pixel position of a coordinate on the canvas (may fall outside it). */
  project: (lat: number, lon: number) => { x: number; y: number };
}

const clampLat = (lat: number) => Math.max(-85.0511, Math.min(85.0511, lat));

/** Fractional tile coordinates of a point at a zoom level (Web Mercator). */
export function worldTile(lat: number, lon: number, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom;
  const rad = (clampLat(lat) * Math.PI) / 180;
  return { x: ((lon + 180) / 360) * n, y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n };
}

export function buildTileMap(lat: number, lon: number, zoom: number, cols = 3, rows = 3): TileMap {
  const n = 2 ** zoom;
  const c = worldTile(lat, lon, zoom);
  const width = cols * TILE_PX, height = rows * TILE_PX;
  const originX = c.x - width / 2 / TILE_PX; // world tile coordinate of the canvas' left edge
  const originY = c.y - height / 2 / TILE_PX;
  const tiles: Tile[] = [];
  for (let ty = Math.floor(originY); ty <= Math.floor(originY + rows); ty++) {
    for (let tx = Math.floor(originX); tx <= Math.floor(originX + cols); tx++) {
      if (ty < 0 || ty >= n) continue;
      const wrapped = ((tx % n) + n) % n;
      tiles.push({
        key: `${zoom}/${wrapped}/${ty}@${tx}`,
        url: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${ty}.png`,
        left: (tx - originX) * TILE_PX,
        top: (ty - originY) * TILE_PX,
      });
    }
  }
  const project = (la: number, lo: number) => {
    const p = worldTile(la, lo, zoom);
    return { x: (p.x - originX) * TILE_PX, y: (p.y - originY) * TILE_PX };
  };
  return { width, height, tiles, project };
}

/** Ground resolution of a Web Mercator pixel (256 px tiles) at a latitude and zoom. */
export const metersPerPixel = (lat: number, zoom: number): number =>
  (156543.03392 * Math.cos((clampLat(lat) * Math.PI) / 180)) / 2 ** zoom;

/** Great-circle distance in km. */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad, dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Same 0.1-degree cell the server snaps to (backend/app/services/uv_provider.py cell_key), as a comparable string. */
export const cellId = (lat: number, lon: number): string => `${Math.round(lat * 10) / 10},${Math.round(lon * 10) / 10}`;

export const formatKm = (km: number): string => (km < 1 ? "menos de 1 km" : km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`);
