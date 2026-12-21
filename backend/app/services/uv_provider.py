"""UV data providers. Open-Meteo is the primary live source (free, no key).

The provider interface lets the campus weather station be added later as
another source without touching the rest of the system.
"""
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Protocol

import httpx

from app.config import Settings
from app.domain.clearsky import clear_sky_uvi, local_to_utc

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"


class UVUnavailable(Exception):
    """No fresh data and no cached data to fall back on."""


@dataclass
class UVSnapshot:
    time: str  # local ISO time of the current reading
    uvi: float
    cloud_cover: float | None
    hourly: list[dict]  # [{'time','uvi','uvi_clear_sky'}]
    source: str
    elevation_m: float | None
    fetched_at: float = field(default_factory=time.time)
    stale: bool = False
    uvi_model: float | None = None  # raw Open-Meteo value before any correction
    correction: str = "none"  # "none" | "clear_sky"


class UVProvider(Protocol):
    def fetch(self) -> UVSnapshot: ...


class OpenMeteoProvider:
    name = "Open-Meteo"

    def __init__(self, settings: Settings, client: httpx.Client | None = None,
                 lat: float | None = None, lon: float | None = None):
        self.s = settings
        self.client = client or httpx.Client(timeout=15)
        # Per-location providers (S-04) query their own cell; the default is the campus.
        self.lat = settings.latitude if lat is None else lat
        self.lon = settings.longitude if lon is None else lon

    def fetch(self) -> UVSnapshot:
        params = {
            "latitude": self.lat,
            "longitude": self.lon,
            "current": "uv_index,cloud_cover",
            "hourly": "uv_index,uv_index_clear_sky",
            "timezone": self.s.timezone,
            "forecast_days": 1,
            # Pinned (A-03): "best_match" may switch model silently and change the UV we show.
            "models": "gfs_global",
        }
        r = self.client.get(OPEN_METEO_URL, params=params)
        r.raise_for_status()
        d = r.json()
        h = d["hourly"]
        hourly = [
            {
                "time": t,
                "uvi": round(float(u), 2),
                "uvi_clear_sky": round(float(c), 2),
            }
            for t, u, c in zip(h["time"], h["uv_index"], h["uv_index_clear_sky"])
            if u is not None and c is not None
        ]
        cur = d["current"]
        uvi = round(float(cur["uv_index"]), 2)
        elevation = d.get("elevation")
        correction = "none"
        if self.s.uv_correction == "clear_sky":
            offset = d.get("utc_offset_seconds", -5 * 3600)
            hourly = [self._correct_hour(x, elevation, offset) for x in hourly]
            now_hour = cur["time"][:13] + ":00"
            match = next((x for x in hourly if x["time"] == now_hour), None)
            uvi = self._correct_value(cur["time"], uvi, match, elevation, offset)
            correction = "clear_sky"
        return UVSnapshot(
            time=cur["time"],
            uvi=uvi,
            cloud_cover=cur.get("cloud_cover"),
            hourly=hourly,
            source=self.name,
            elevation_m=elevation,
            uvi_model=round(float(cur["uv_index"]), 2),
            correction=correction,
        )

    def _physical(self, local_time: str, elevation: float | None, offset: int) -> float:
        return self.s.uv_calibration_factor * clear_sky_uvi(
            self.lat, self.lon, local_to_utc(local_time, offset),
            elevation or 0.0, self.s.uv_ozone_du, self.s.uv_altitude_gain_per_km)

    def _correct_hour(self, h: dict, elevation: float | None, offset: int) -> dict:
        """Physical clear-sky UVI x the model's own cloud ratio; never below the raw model value."""
        model, model_clear = h["uvi"], h["uvi_clear_sky"]
        phys = self._physical(h["time"], elevation, offset)
        return {**h, "uvi": round(max(model, phys * _cloud_ratio(model, model_clear)), 2),
                "uvi_clear_sky": round(max(model_clear, phys), 2),
                "uvi_model": model, "uvi_clear_model": model_clear}

    def _correct_value(self, local_time: str, model: float, hour: dict | None, elevation: float | None, offset: int) -> float:
        phys = self._physical(local_time, elevation, offset)
        ratio = _cloud_ratio(model, hour["uvi_clear_model"]) if hour else 1.0
        return round(max(model, phys * ratio), 2)


def _cloud_ratio(model: float, model_clear: float) -> float:
    return min(model / model_clear, 1.0) if model_clear > 0.05 else 1.0


class CachedUV:
    """TTL cache with stale fallback: a rural user should still get an answer
    (flagged as stale) if the upstream API is briefly unreachable."""

    def __init__(self, provider: UVProvider, ttl_seconds: int):
        self.provider = provider
        self.ttl = ttl_seconds
        self._snap: UVSnapshot | None = None
        self._lock = threading.Lock()

    # A user pressing "update" gets a new upstream call even if the cache is still valid, but never more often than this
    # (the cache is shared by everyone in the cell, and the upstream API is free and rate limited).
    MIN_FORCE_INTERVAL_S = 15.0

    def get(self, force: bool = False) -> UVSnapshot:
        with self._lock:
            age = time.time() - self._snap.fetched_at if self._snap else None
            if age is not None and age < (self.MIN_FORCE_INTERVAL_S if force else self.ttl):
                return self._snap
            try:
                self._snap = self.provider.fetch()
            except (httpx.HTTPError, KeyError, ValueError) as exc:
                if self._snap is None:
                    raise UVUnavailable(str(exc)) from exc
                self._snap.stale = True
            return self._snap


# Mainland Ecuador (S-04 scope: Urcuqui, Imbabura and its surroundings; scalable to the rest of the country).
LAT_RANGE = (-5.1, 1.5)
LON_RANGE = (-81.1, -75.1)
CELL_DEG = 0.1


def cell_key(lat: float, lon: float) -> tuple[float, float]:
    """Snap a point to the centre of its 0.1-degree cell, so nearby users share one upstream call."""
    return (round(round(lat / CELL_DEG) * CELL_DEG, 1), round(round(lon / CELL_DEG) * CELL_DEG, 1))


class UVCells:
    """Bounded LRU of CachedUV per 0.1-degree cell. Bounded on purpose: an open endpoint must not let
    a client grow memory or the upstream call rate without limit."""

    def __init__(self, factory, ttl_seconds: int, max_cells: int = 64):
        self._factory = factory  # (lat, lon) -> UVProvider
        self._ttl = ttl_seconds
        self._max = max_cells
        self._cells: "OrderedDict[tuple[float, float], CachedUV]" = OrderedDict()
        self._lock = threading.Lock()

    def get(self, lat: float, lon: float) -> tuple[CachedUV, tuple[float, float]]:
        key = cell_key(lat, lon)
        with self._lock:
            if key in self._cells:
                self._cells.move_to_end(key)
            else:
                self._cells[key] = CachedUV(self._factory(*key), self._ttl)
                while len(self._cells) > self._max:
                    self._cells.popitem(last=False)
            return self._cells[key], key

    def __len__(self) -> int:
        return len(self._cells)


def age_minutes(snap: UVSnapshot) -> int:
    return int((time.time() - snap.fetched_at) // 60)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
