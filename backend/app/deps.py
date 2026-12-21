from fastapi import HTTPException, Query, Request

from app.services.uv_provider import LAT_RANGE, LON_RANGE, CachedUV


def get_uv(request: Request) -> CachedUV:
    return request.app.state.uv


def get_uv_for(
    request: Request,
    lat: float | None = Query(None, description="Optional latitude; snapped to a 0.1 degree cell"),
    lon: float | None = Query(None, description="Optional longitude; snapped to a 0.1 degree cell"),
) -> CachedUV:
    """The campus reading by default; with lat+lon, the reading of that 0.1-degree cell (S-04).

    Coordinates only pick the cell and are not stored by the app (note: web-server access logs can include query strings).
    """
    if lat is None and lon is None:
        return request.app.state.uv
    if lat is None or lon is None:
        raise HTTPException(422, "lat and lon must be given together")
    if not (LAT_RANGE[0] <= lat <= LAT_RANGE[1] and LON_RANGE[0] <= lon <= LON_RANGE[1]):
        raise HTTPException(422, "coordinates outside mainland Ecuador")
    cache, _ = request.app.state.uv_cells.get(lat, lon)
    return cache
