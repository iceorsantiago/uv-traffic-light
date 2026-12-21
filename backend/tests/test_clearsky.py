from datetime import datetime, timezone

import httpx
import respx

from app.config import Settings
from app.domain.clearsky import clear_sky_uvi
from app.services.uv_provider import OpenMeteoProvider

LAT, LON, ELEV = 0.4167, -78.2, 2297.0


def _noon(month, day):
    # local solar noon at 78.2 W is ~17:13 UTC
    return max(clear_sky_uvi(LAT, LON, datetime(2025, month, day, h, m, tzinfo=timezone.utc), ELEV)
               for h in (16, 17) for m in range(0, 60, 10))


def test_equinox_clear_sky_ceiling_is_above_model_max():
    # The raw model never exceeded 10.45; the physical ceiling at 2300 m on the equinox is ~16-18.
    assert 15 < _noon(3, 20) < 19


def test_night_and_horizon_are_zero():
    assert clear_sky_uvi(LAT, LON, datetime(2025, 3, 20, 6, 0, tzinfo=timezone.utc), ELEV) == 0.0  # 01:00 local


def test_altitude_raises_uvi():
    t = datetime(2025, 3, 20, 17, 13, tzinfo=timezone.utc)
    assert clear_sky_uvi(LAT, LON, t, 2300) > clear_sky_uvi(LAT, LON, t, 0)


def _payload(model_noon=9.0, clear=10.0):
    times = [f"2025-03-20T{h:02d}:00" for h in range(24)]
    uv = [model_noon if h == 12 else 0.0 for h in range(24)]
    cl = [clear if h == 12 else 0.0 for h in range(24)]
    return {"elevation": ELEV, "utc_offset_seconds": -18000,
            "current": {"time": "2025-03-20T12:00", "uv_index": model_noon, "cloud_cover": 10},
            "hourly": {"time": times, "uv_index": uv, "uv_index_clear_sky": cl}}


def _fetch(settings, payload):
    with respx.mock:
        respx.get("https://api.open-meteo.com/v1/forecast").mock(return_value=httpx.Response(200, json=payload))
        return OpenMeteoProvider(settings).fetch()


def test_provider_correction_raises_clear_peak_and_keeps_cloud_ratio():
    snap = _fetch(Settings(uv_correction="clear_sky"), _payload(model_noon=9.0, clear=10.0))
    noon = snap.hourly[12]
    assert snap.correction == "clear_sky" and snap.uvi_model == 9.0
    assert noon["uvi_model"] == 9.0 and noon["uvi_clear_sky"] > 14
    assert 0.88 < noon["uvi"] / noon["uvi_clear_sky"] < 0.92  # 9/10 cloud ratio preserved
    assert snap.uvi > 9.0


def test_provider_correction_never_lowers_and_can_be_disabled():
    raw = _fetch(Settings(uv_correction="none"), _payload())
    assert raw.uvi == 9.0 and raw.correction == "none"
    big = _fetch(Settings(uv_correction="clear_sky"), _payload(model_noon=30, clear=30))
    assert big.uvi >= 30  # never below the raw model


def test_provider_pins_the_model_and_one_day(settings=Settings(uv_correction="none")):
    """A-03: 'best_match' can change model without notice; the request must name it."""
    with respx.mock:
        route = respx.get("https://api.open-meteo.com/v1/forecast").mock(
            return_value=httpx.Response(200, json=_payload()))
        OpenMeteoProvider(settings).fetch()
    params = route.calls.last.request.url.params
    assert params["models"] == "gfs_global" and params["forecast_days"] == "1"
