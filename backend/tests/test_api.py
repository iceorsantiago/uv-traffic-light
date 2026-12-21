import httpx
import pytest
import respx

from app.config import Settings
from app.models import AlertEvent
from app.services.alerts import check_and_dispatch
from app.services.uv_provider import CachedUV, OpenMeteoProvider, UVUnavailable
from tests.conftest import make_snapshot


def test_current_endpoint(client):
    d = client.get("/api/uv/current").json()
    assert d["uvi"] == 9.7 and d["level"]["light"] == "red" and d["level"]["key"] == "very_high"
    assert len(d["exposure"]) == 6 and d["health_advice"]


def test_forecast_endpoint(client):
    d = client.get("/api/uv/forecast").json()
    assert len(d["hours"]) == 24 and d["windows"]


def test_advice_validation(client):
    ok = client.get("/api/advice", params={"crop": "maize", "stage": "harvest"})
    assert ok.status_code == 200 and ok.json()["references"]
    assert client.get("/api/advice", params={"crop": "x", "stage": "harvest"}).status_code == 422


def test_profile_roundtrip(client):
    body = {"phone": "+593991112222", "crop": "tomato", "stage": "flowering", "skin_type": 3, "alerts": True}
    assert client.put("/api/farmers", json=body).status_code == 200
    got = client.post("/api/farmers/lookup", json={"phone": "+593991112222"}).json()
    assert got["crop"] == "tomato" and got["alerts"] is True


def test_profile_validation(client):
    bad = {"phone": "+593991112222", "crop": "unobtainium"}
    assert client.put("/api/farmers", json=bad).status_code == 422
    assert client.put("/api/farmers", json={"phone": "12"}).status_code == 422


def test_simulate_endpoint(client):
    d = client.post("/api/messages/simulate", json={"phone": "+593991112222", "text": "UB"}).json()
    assert "ROJO" in d["reply"] and d["chars"] <= 160


def test_twilio_webhook_returns_twiml(client):
    r = client.post("/webhooks/twilio", data={"Body": "UB", "From": "whatsapp:+593991112222"})
    assert r.status_code == 200 and r.headers["content-type"].startswith("application/xml")
    assert "<Message>UV 9.7 ROJO" in r.text


def test_gateway_endpoint_same_logic_as_twilio(client):
    r = client.post("/api/gateway/sms", json={"from": "+593991112222", "body": "uv"})
    assert r.status_code == 200 and "ROJO" in r.json()["reply"]


def test_gateway_requires_token_when_configured(client, monkeypatch):
    from app.config import get_settings
    monkeypatch.setattr(get_settings(), "gateway_token", "s3cret")
    body = {"from": "+593991112222", "body": "uv"}
    assert client.post("/api/gateway/sms", json=body).status_code == 401
    assert client.post("/api/gateway/sms", json=body, headers={"X-Gateway-Token": "bad"}).status_code == 401
    assert client.post("/api/gateway/sms", json=body, headers={"X-Gateway-Token": "s3cret"}).status_code == 200


def test_twilio_signature_enforced_when_token_set(client, monkeypatch):
    from app.config import get_settings
    s = get_settings()
    monkeypatch.setattr(s, "twilio_auth_token", "secret")
    r = client.post("/webhooks/twilio", data={"Body": "UV", "From": "+593991112222"})
    assert r.status_code == 403


def test_upstream_failure_serves_stale_then_unavailable():
    s = Settings()
    with respx.mock:
        route = respx.get("https://api.open-meteo.com/v1/forecast")
        route.mock(side_effect=httpx.ConnectError("down"))
        cache = CachedUV(OpenMeteoProvider(s), 0)  # ttl 0: always refetch
        with pytest.raises(UVUnavailable):
            cache.get()
        cache._snap = make_snapshot()  # a previous good reading exists
        snap = cache.get()
        assert snap.stale is True and snap.uvi == 9.7


def test_alert_fires_on_rise_only_once_and_notifies_optin(client, db):
    client.put("/api/farmers", json={"phone": "+593991112222", "alerts": True, "alert_threshold": "yellow"})
    s = Settings()
    assert check_and_dispatch(make_snapshot(uvi=1), db, s) is None  # green: no alert
    ev = check_and_dispatch(make_snapshot(uvi=4), db, s)  # yellow
    assert ev and ev.light == "yellow"
    assert check_and_dispatch(make_snapshot(uvi=4.5), db, s) is None  # same level: no spam
    assert check_and_dispatch(make_snapshot(uvi=9), db, s).light == "red"  # rise again
    out = client.get("/api/simulator/outbox", params={"phone": "+593991112222"}).json()
    assert len(out) == 2
    assert client.get("/api/alerts/latest").json()[0]["light"] == "red"
    assert db.query(AlertEvent).count() == 2


def test_simulate_is_rate_limited_per_client(client):
    body = {"phone": "+593991112222", "text": "UV"}
    codes = [client.post("/api/messages/simulate", json=body, headers={"X-Forwarded-For": "9.9.9.9"}).status_code
             for _ in range(21)]
    assert codes[:20] == [200] * 20 and codes[20] == 429
    # another caller is not affected by the first one's burst
    assert client.post("/api/messages/simulate", json=body, headers={"X-Forwarded-For": "8.8.8.8"}).status_code == 200


def test_rate_limiter_window_expires():
    from app.ratelimit import RateLimiter
    t = [0.0]
    rl = RateLimiter(max_calls=2, window_seconds=10, clock=lambda: t[0])
    assert rl.allow("a") and rl.allow("a") and not rl.allow("a")
    t[0] = 11.0
    assert rl.allow("a")


class CountingProvider:
    def __init__(self, snap):
        self.snap, self.calls = snap, 0

    def fetch(self):
        self.calls += 1
        self.snap.fetched_at = __import__("time").time()
        return self.snap


def test_fresh_skips_cache_but_not_more_than_every_15_seconds(snap):
    import time
    from app.services.uv_provider import CachedUV
    p = CountingProvider(snap)
    uv = CachedUV(p, 600)
    uv.get(); uv.get()
    assert p.calls == 1                      # normal reads use the 10-minute cache
    uv.get(force=True)
    assert p.calls == 1                      # forced too soon: shared cache protects the upstream API
    snap.fetched_at = time.time() - 16
    uv.get(force=True)
    assert p.calls == 2                      # forced after 15 s: a real new reading


def test_current_accepts_fresh_and_reports_fetch_time(client):
    plain = client.get("/api/uv/current").json()
    fresh = client.get("/api/uv/current?fresh=true")
    assert fresh.status_code == 200 and "fetched_at" in fresh.json() and fresh.json()["uvi"] == plain["uvi"]
    assert client.get("/api/uv/forecast?fresh=true").status_code == 200


def test_twilio_alias_paths_return_twiml(client):
    for path in ("/api/sms/twilio", "/api/sms/process"):
        r = client.post(path, data={"Body": "UB", "From": "whatsapp:+593991112222"})
        assert r.status_code == 200 and "<Message>UV" in r.text


def test_esp32_returns_plain_text_and_checks_token(client, monkeypatch):
    from app.config import get_settings
    data = {"Body": "uv", "From": "+593991112222"}
    r = client.post("/api/sms/esp32", data=data)
    assert r.status_code == 200 and r.headers["content-type"].startswith("text/plain")
    assert r.text.startswith("UV") and len(r.text) <= 160 and "<" not in r.text
    monkeypatch.setattr(get_settings(), "gateway_token", "s3cret")
    assert client.post("/api/sms/esp32", data=data).status_code == 401
    assert client.post("/api/sms/esp32?token=s3cret", data=data).status_code == 200
    assert client.post("/api/sms/esp32", data=data, headers={"X-Gateway-Token": "s3cret"}).status_code == 200
