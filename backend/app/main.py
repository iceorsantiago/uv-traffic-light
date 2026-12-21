import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import Farmer
from app.ratelimit import RateLimiter
from app.routers import auth, farmers, messages, uv
from app.services.alerts import check_and_dispatch
from app.services.messaging import hash_phone
from app.services.uv_provider import CachedUV, OpenMeteoProvider, UVCells, UVUnavailable

log = logging.getLogger("semaforo")


def _alert_tick(app: FastAPI):
    try:
        snap = app.state.uv.get()
    except UVUnavailable:
        return
    with SessionLocal() as db:
        check_and_dispatch(snap, db, get_settings())


async def _alert_loop(app: FastAPI):
    interval = get_settings().alert_check_seconds
    while True:
        try:
            await asyncio.to_thread(_alert_tick, app)
        except Exception:  # keep the loop alive
            log.exception("alert tick failed")
        await asyncio.sleep(interval)


def seed_demo_profile() -> None:
    """One example profile so the demo has a user after Render wipes its ephemeral disk (R-08)."""
    s = get_settings()
    ph = hash_phone(s.demo_phone, s.phone_hash_secret)
    with SessionLocal() as db:
        if db.get(Farmer, ph) is None:
            db.add(Farmer(phone_hash=ph, crop="maize", stage="vegetative", skin_type=3, lang="es"))
            db.commit()


async def _warm_up(app: FastAPI) -> None:
    """Fill the UV cache before accepting traffic (R-04). Bounded, and a failure never blocks startup:
    the endpoints already answer 503 / stale data on their own."""
    try:
        await asyncio.wait_for(asyncio.to_thread(app.state.uv.get), timeout=get_settings().warmup_seconds)
    except (asyncio.TimeoutError, UVUnavailable):
        log.warning("UV warm-up did not finish; serving without a first reading")
    except Exception:
        log.exception("UV warm-up failed")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    if get_settings().seed_demo:
        seed_demo_profile()
    await _warm_up(app)
    task = asyncio.create_task(_alert_loop(app))
    yield
    task.cancel()


class CachedStatic(StaticFiles):
    """Static PWA with sensible caching (R-07): hashed files under assets/ never change, so they cache for a
    year; the HTML shell, service worker and manifest must always be revalidated so a deploy reaches users."""

    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            p = path.replace("\\", "/").lstrip("/")  # Starlette uses OS separators (backslashes on Windows)
            if p.startswith("assets/"):
                response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
            elif p in ("sw.js", "manifest.webmanifest") or response.headers.get("content-type", "").startswith("text/html"):
                response.headers["Cache-Control"] = "no-cache"
            else:
                response.headers["Cache-Control"] = "public, max-age=3600"
        return response


def create_app(uv_cache: CachedUV | None = None, background: bool = True, cell_factory=None) -> FastAPI:
    s = get_settings()
    app = FastAPI(title="UV Willak", version="0.1.0", lifespan=lifespan if background else None)
    app.state.uv = uv_cache or CachedUV(OpenMeteoProvider(s), s.uv_cache_ttl_seconds)
    app.state.uv_cells = UVCells(cell_factory or (lambda lat, lon: OpenMeteoProvider(s, lat=lat, lon=lon)),
                                 s.uv_cache_ttl_seconds, s.uv_cells_max)
    app.state.sim_limiter = RateLimiter(max_calls=20)  # public simulator: 20 messages per minute per client
    app.add_middleware(GZipMiddleware, minimum_size=500)
    app.add_middleware(CORSMiddleware, allow_origins=s.cors_list, allow_methods=["*"], allow_headers=["*"])
    app.include_router(uv.router)
    app.include_router(farmers.router)
    app.include_router(messages.router)
    app.include_router(auth.router)
    # Single-service deployment: serve the built PWA from the same origin as the API.
    dist = Path(s.frontend_dist) if s.frontend_dist else None
    if dist and dist.is_dir():
        app.mount("/", CachedStatic(directory=dist, html=True), name="frontend")
    return app


app = create_app()
