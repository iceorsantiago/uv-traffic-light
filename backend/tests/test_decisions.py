"""Tests for the recorded design decisions: thresholds (D-01..D-03), per-cell API (S-04), sun geometry (S-02),
deployment behaviour (R-04..R-08) and message text (C-06, M-01)."""
import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.database import get_db
from app.domain.classification import LEVELS, LIGHT_ES, LIGHTS, classify
from app.domain.clearsky import solar_geometry
from app.domain.exposure import SKIN_TYPES_ES
from app.main import _warm_up, create_app, seed_demo_profile
from app.models import Farmer
from app.services import messaging
from app.services.uv_provider import CachedUV, UVCells, UVUnavailable, cell_key
from tests.conftest import FakeProvider, make_snapshot


# ---------- D-01 / D-02 / D-03: one threshold map, one light table ----------
def test_red_starts_at_who_high():
    assert classify(5.9).light == "yellow" and classify(5.95).key == "high"  # 5.95 rounds to 6.0
    assert classify(6.0).light == "red" and classify(7.9).light == "red"


def test_who_bar_is_unchanged_and_five_levels():
    assert [lv.key for lv in LEVELS] == ["low", "moderate", "high", "very_high", "extreme"]
    assert [lv.hex for lv in LEVELS] == ["#299501", "#F7E400", "#F95901", "#D90011", "#6B49C8"]
    assert [lv.light for lv in LEVELS] == ["green", "yellow", "red", "red", "red"]


def test_light_table_is_the_single_source_for_word_hex_and_headline():
    assert set(LIGHTS) == {"green", "yellow", "red"}
    assert LIGHT_ES == {k: v.es for k, v in LIGHTS.items()}
    assert LIGHTS["yellow"].hex == "#F7B500"  # one yellow for the semaforo (C-03)
    assert all(v.headline for v in LIGHTS.values())


def test_meta_exposes_the_same_table(client):
    m = client.get("/api/meta").json()
    assert m["lights"]["red"] == {"es": "ROJO", "hex": "#D90011", "headline": LIGHTS["red"].headline}
    assert [lv["light"] for lv in m["levels"]] == ["green", "yellow", "red", "red", "red"]


def test_alerts_use_the_new_red_from_uvi_6(client, db):
    from app.services.alerts import check_and_dispatch
    s = Settings()
    assert check_and_dispatch(make_snapshot(uvi=4), db, s).light == "yellow"
    ev = check_and_dispatch(make_snapshot(uvi=6.5), db, s)
    assert ev and ev.light == "red" and "ROJO" in ev.message  # earlier than before (D-01)


# ---------- C-06: message text coherent with the new red ----------
def reply(db, text="uv", uvi=9.7):
    return messaging.handle_message(text, "+593991112222", make_snapshot(uvi=uvi), db, Settings())


def test_sms_for_who_high_says_reduce_not_avoid(db):
    r = reply(db, uvi=6.5)
    assert "ROJO" in r and "Alto" in r and "Reduzca" in r and "Evite" not in r and len(r) <= 160


@pytest.mark.parametrize("uvi,word", [(1, "Sin riesgo"), (4, "Sombrero"), (9.7, "Evite"), (12.5, "Evite")])
def test_sms_health_text_per_who_level(db, uvi, word):
    r = reply(db, uvi=uvi)
    assert word in r and len(r) <= 160 and r.isascii()


def test_hora_marks_the_wider_red_window():
    r = messaging.hora_reply(make_snapshot(hour=6))
    assert "Evite 10:00" in r  # red starts at 10:00 now (7.15 is WHO "high")


# ---------- M-01 ----------
def test_no_skin_type_text_suggests_protection_is_unnecessary():
    assert "necesita protección" in SKIN_TYPES_ES[6]
    assert all("casi nunca" not in v for v in SKIN_TYPES_ES.values())


# ---------- S-02: sun geometry ----------
def _day_profile(date: str) -> tuple[int, int, int]:
    """(sunrise, solar noon, sunset) as minutes after local midnight (UTC-5), from our solar geometry."""
    base = datetime.fromisoformat(date).replace(tzinfo=timezone.utc) + timedelta(hours=5)
    els = [(m, solar_geometry(0.4167, -78.2, base + timedelta(minutes=m))["elevation_deg"]) for m in range(24 * 60)]
    up = [m for m, e in els if e > 0]
    return up[0], max(els, key=lambda x: x[1])[0], up[-1]


def hm(h: int, m: int) -> int:
    return h * 60 + m


def test_sun_times_at_the_campus_match_an_independent_reference():
    """Reference values from the `astral` library (independent implementation), run on 2026-10-21 for
    lat 0.4167, lon -78.2: sunrise 05:54, solar noon 11:57, sunset 18:00 local. Solar noon is NOT 12:00:
    it depends on longitude (-78.2 vs the -75 meridian) and on the equation of time, which changes with the date."""
    rise, noon, sunset = _day_profile("2026-10-21")
    assert hm(5, 45) <= rise <= hm(6, 5)
    assert hm(11, 50) <= noon <= hm(12, 5)
    assert hm(17, 50) <= sunset <= hm(18, 10)


def test_solar_noon_moves_with_the_season():
    # astral: 2026-03-20 noon 12:20; 2026-12-21 noon 12:10 (equation of time)
    assert hm(12, 12) <= _day_profile("2026-03-20")[1] <= hm(12, 28)
    assert hm(12, 2) <= _day_profile("2026-12-21")[1] <= hm(12, 18)


def test_hour_angle_is_negative_in_the_morning_positive_in_the_afternoon():
    am = solar_geometry(0.4167, -78.2, datetime(2026, 10, 21, 13, 0, tzinfo=timezone.utc))  # 08:00 local
    pm = solar_geometry(0.4167, -78.2, datetime(2026, 10, 21, 20, 0, tzinfo=timezone.utc))  # 15:00 local
    assert am["hour_angle_deg"] < 0 < pm["hour_angle_deg"]


# ---------- S-04: lat/lon with a 0.1-degree cell cache ----------
def test_cell_key_snaps_to_tenth_of_a_degree():
    assert cell_key(0.4167, -78.2) == cell_key(0.4499, -78.1501) == (0.4, -78.2)
    assert cell_key(0.4167, -78.2) != cell_key(0.5501, -78.2)


@pytest.fixture
def cell_client(db, snap):
    made = []

    def factory(lat, lon):
        made.append((lat, lon))
        return FakeProvider(make_snapshot(uvi=3.0 + lat * 10))

    app = create_app(uv_cache=CachedUV(FakeProvider(snap), 600), background=False, cell_factory=factory)
    app.dependency_overrides[get_db] = lambda: db
    c = TestClient(app)
    c.made = made
    return c


def test_default_is_the_campus_reading(cell_client):
    assert cell_client.get("/api/uv/current").json()["uvi"] == 9.7 and cell_client.made == []


def test_two_points_in_one_cell_share_one_upstream_call(cell_client):
    a = cell_client.get("/api/uv/current", params={"lat": 0.41, "lon": -78.19}).json()
    b = cell_client.get("/api/uv/current", params={"lat": 0.44, "lon": -78.16}).json()
    assert a["uvi"] == b["uvi"] and len(cell_client.made) == 1


def test_distinct_cells_give_distinct_readings(cell_client):
    a = cell_client.get("/api/uv/current", params={"lat": 0.4, "lon": -78.2}).json()
    b = cell_client.get("/api/uv/current", params={"lat": 0.9, "lon": -78.2}).json()
    assert a["uvi"] != b["uvi"] and len(cell_client.made) == 2


@pytest.mark.parametrize("params", [{"lat": 0.4}, {"lon": -78.2}, {"lat": 40.0, "lon": -78.2}, {"lat": 0.4, "lon": 10.0}])
def test_bad_coordinates_are_rejected(cell_client, params):
    assert cell_client.get("/api/uv/current", params=params).status_code == 422


def test_cell_cache_is_bounded():
    cells = UVCells(lambda lat, lon: FakeProvider(make_snapshot()), 600, max_cells=3)
    for i in range(10):
        cells.get(0.0 + i * 0.2, -78.0)
    assert len(cells) == 3


# ---------- R-04: warm-up ----------
class CountingProvider(FakeProvider):
    def __init__(self, snap):
        super().__init__(snap)
        self.calls = 0

    def fetch(self):
        self.calls += 1
        return super().fetch()


class DownProvider:
    def fetch(self):
        import httpx
        raise httpx.ConnectError("down")


def test_warm_up_fills_the_cache_before_serving():
    p = CountingProvider(make_snapshot())
    app = create_app(uv_cache=CachedUV(p, 600), background=False)
    asyncio.run(_warm_up(app))
    assert p.calls == 1
    app.state.uv.get()
    assert p.calls == 1  # the first real request is served from the warmed cache


def test_warm_up_failure_never_blocks_startup():
    app = create_app(uv_cache=CachedUV(DownProvider(), 600), background=False)
    asyncio.run(_warm_up(app))  # must not raise
    with pytest.raises(UVUnavailable):
        app.state.uv.get()


# ---------- R-05 / R-06: public URL and CORS ----------
def test_public_url_falls_back_to_the_one_render_sets(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://uv.onrender.com/")
    assert Settings(public_base_url="").effective_public_base_url == "https://uv.onrender.com"
    assert Settings(public_base_url="https://custom.example").effective_public_base_url == "https://custom.example"


def test_cors_has_no_wildcard_and_includes_only_the_own_origin(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_URL", "https://uv.onrender.com")
    s = Settings(cors_origins="http://localhost:5173")
    assert "*" not in s.cors_list and "https://uv.onrender.com" in s.cors_list
    assert "https://evil.example" not in s.cors_list


def test_cors_rejects_a_foreign_origin(client):
    r = client.get("/api/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in r.headers


# ---------- R-07: compression and caching ----------
@pytest.fixture
def static_client(tmp_path, monkeypatch, snap, db):
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("<!doctype html><title>x</title>")
    (tmp_path / "sw.js").write_text("// sw")
    (tmp_path / "manifest.webmanifest").write_text("{}")
    (tmp_path / "icon.svg").write_text("<svg/>")
    (tmp_path / "assets" / "index-abc123.js").write_text("console.log(1)")
    from app import config
    monkeypatch.setattr(config.get_settings(), "frontend_dist", str(tmp_path))
    app = create_app(uv_cache=CachedUV(FakeProvider(snap), 600), background=False)
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


def test_hashed_assets_cache_for_a_year_but_the_shell_never_does(static_client):
    assert "immutable" in static_client.get("/assets/index-abc123.js").headers["cache-control"]
    for path in ("/", "/index.html", "/sw.js", "/manifest.webmanifest"):
        assert static_client.get(path).headers["cache-control"] == "no-cache", path
    assert "max-age=3600" in static_client.get("/icon.svg").headers["cache-control"]


def test_api_responses_are_gzipped(client):
    r = client.get("/api/meta", headers={"Accept-Encoding": "gzip"})
    assert r.headers.get("content-encoding") == "gzip"


# ---------- R-08: demo seed ----------
def test_demo_profile_is_seeded_once(db, monkeypatch):
    import app.main as m
    monkeypatch.setattr(m, "SessionLocal", lambda: db)
    seed_demo_profile()
    seed_demo_profile()  # idempotent
    assert db.query(Farmer).count() == 1
    f = db.query(Farmer).one()
    assert (f.crop, f.stage, f.skin_type) == ("maize", "vegetative", 3)
