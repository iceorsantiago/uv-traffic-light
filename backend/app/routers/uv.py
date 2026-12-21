from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query

from app.config import get_settings
from app.deps import get_uv_for
from app.domain.advice import STAGE_KEYS, agro_advice, health_advice, knowledge
from app.domain.classification import LEVELS, LIGHT_ES, LIGHTS, classify
from app.domain.exposure import SKIN_TYPES_ES, all_skin_types
from app.domain.planner import build_windows
from app.services.uv_provider import CachedUV, UVUnavailable, age_minutes

router = APIRouter(prefix="/api")


def _level(uvi: float) -> dict:
    lv = classify(uvi)
    return {
        "key": lv.key, "name": lv.name_es, "name_qu": lv.name_qu, "hex": lv.hex,
        "who_color": lv.who_color, "light": lv.light, "light_es": LIGHT_ES[lv.light],
    }


def _snap(uv: CachedUV, fresh: bool = False):
    try:
        return uv.get(force=fresh)
    except UVUnavailable:
        raise HTTPException(503, "UV data temporarily unavailable")


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/meta")
def meta():
    s = get_settings()
    kb = knowledge()
    return {
        "crops": {k: v["es"] for k, v in kb["crops"].items()},
        "stages": {k: kb["stages"][k]["es"] for k in STAGE_KEYS},
        "skin_types": SKIN_TYPES_ES,
        "kichwa_enabled": s.enable_kichwa,
        # One table for colour, word and headline (D-03): clients may read it instead of hard-coding it.
        "lights": {k: {"es": v.es, "hex": v.hex, "headline": v.headline} for k, v in LIGHTS.items()},
        "levels": [{"key": lv.key, "name": lv.name_es, "hex": lv.hex, "who_color": lv.who_color, "light": lv.light} for lv in LEVELS],
        "location": {"lat": s.latitude, "lon": s.longitude, "name": "Yachay Tech / Urcuqui"},
    }


@router.get("/uv/current")
def current(fresh: bool = Query(False, description="Skip the server cache (at most one upstream call per 15 s per cell)"),
            uv: CachedUV = Depends(get_uv_for)):
    s = _snap(uv, fresh)
    return {
        "fetched_at": datetime.fromtimestamp(s.fetched_at, timezone.utc).isoformat(),
        "uvi": s.uvi, "time": s.time, "cloud_cover": s.cloud_cover, "source": s.source,
        "elevation_m": s.elevation_m, "stale": s.stale, "data_age_min": age_minutes(s),
        "uvi_model": s.uvi_model, "correction": s.correction, "validated": False,
        "level": _level(s.uvi), "health_advice": health_advice(s.uvi),
        "exposure": all_skin_types(s.uvi),
        **({"cell": {"lat": uv.provider.lat, "lon": uv.provider.lon}} if hasattr(uv.provider, "lat") else {}),
    }


@router.get("/uv/forecast")
def forecast(fresh: bool = Query(False, description="Skip the server cache (see /uv/current)"),
             uv: CachedUV = Depends(get_uv_for)):
    s = _snap(uv, fresh)
    hours = [{**h, "light": classify(h["uvi"]).light, "hex": classify(h["uvi"]).hex} for h in s.hourly]
    wins = build_windows(s.hourly)
    return {
        "hours": hours,
        "windows": [w.__dict__ for w in wins],
        "source": s.source, "stale": s.stale, "correction": s.correction,
    }


@router.get("/advice")
def advice(crop: str = Query(...), stage: str = Query(...), uv: CachedUV = Depends(get_uv_for)):
    s = _snap(uv)
    try:
        return agro_advice(s.uvi, crop, stage)
    except ValueError as e:
        raise HTTPException(422, str(e))
