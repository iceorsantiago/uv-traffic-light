import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import create_app
from app.services.uv_provider import CachedUV, UVSnapshot


def make_snapshot(uvi: float = 9.7, hour: int = 11, stale: bool = False) -> UVSnapshot:
    # Realistic equatorial-highland day (shape taken from an Open-Meteo response).
    curve = [0, 0, 0, 0, 0, 0, 0, 0.45, 2.2, 4.5, 7.15, 9.05, 9.7, 8.75, 4.5, 1.95, 2.5, 1.7, 0.35, 0, 0, 0, 0, 0]
    hourly = [{"time": f"2026-10-20T{h:02d}:00", "uvi": curve[h], "uvi_clear_sky": curve[h]} for h in range(24)]
    return UVSnapshot(time=f"2026-10-20T{hour:02d}:00", uvi=uvi, cloud_cover=20.0, hourly=hourly,
                      source="test", elevation_m=2297.0, stale=stale)


class FakeProvider:
    def __init__(self, snap):
        self.snap = snap

    def fetch(self):
        return self.snap


@pytest.fixture
def snap():
    return make_snapshot()


@pytest.fixture
def db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, expire_on_commit=False)()
    yield session
    session.close()


@pytest.fixture
def client(db, snap):
    app = create_app(uv_cache=CachedUV(FakeProvider(snap), 600), background=False)
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)
