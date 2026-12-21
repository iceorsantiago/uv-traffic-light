"""Physical clear-sky UV index estimate for the campus (independent sanity check of the model feed).

Why this exists: at the campus (0.4 N, ~2300 m) the Open-Meteo hourly series peaks at 10.45 over
2023-2025 and never reaches 11, while the Quito records of Parra et al. (2019; instrument not named in the
abstract, reported as congruent with satellite TEMIS values) show UVI > 11 on 40-76 % of days. A physical estimate gives the clear-sky ceiling the model should respect.

Formula (Madronich 1993 / WHO-style approximation, erythemal UVI):
    UVI = 12.5 * mu0^2.42 * (O3 / 300)^-1.23 * (1 + g * altitude_km) * (1 + 0.033 cos(2 pi (doy - 3) / 365))
mu0 = cosine of the solar zenith angle, O3 = total ozone column (Dobson units),
g = altitude gain per km (literature range ~0.06-0.08; the challenge brief mentions 0.10-0.12).

This is an ESTIMATE with several-percent uncertainty and it ignores aerosols and cloud enhancement.
It must be checked against a handheld meter (see docs/UV_VALIDATION_PROTOCOL.md).
"""
import math
from datetime import datetime, timedelta, timezone


def solar_geometry(lat: float, lon: float, utc: datetime) -> dict:
    """NOAA low-precision solar position: cos(zenith), elevation and hour angle (degrees).

    hour_angle_deg is -180..180 with 0 at local solar noon (negative = morning), so the UI can
    place the sun on its arc from east to west. Also used by the PWA/app (ports checked by fixtures).
    """
    doy = utc.timetuple().tm_yday
    frac_hour = utc.hour + utc.minute / 60 + utc.second / 3600
    g = 2 * math.pi / 365 * (doy - 1 + (frac_hour - 12) / 24)
    eqtime = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g)
                       - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
    decl = (0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g)
            + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g))
    true_solar_min = frac_hour * 60 + eqtime + 4 * lon
    ha_deg = true_solar_min / 4 - 180
    ha_deg = (ha_deg + 180) % 360 - 180  # normalise to [-180, 180)
    hour_angle = math.radians(ha_deg)
    lat_r = math.radians(lat)
    mu = math.sin(lat_r) * math.sin(decl) + math.cos(lat_r) * math.cos(decl) * math.cos(hour_angle)
    mu = max(-1.0, min(1.0, mu))
    return {"cos_zenith": mu, "elevation_deg": 90 - math.degrees(math.acos(mu)), "hour_angle_deg": ha_deg}


def cos_zenith(lat: float, lon: float, utc: datetime) -> float:
    """Cosine of the solar zenith angle (NOAA low-precision solar position)."""
    return solar_geometry(lat, lon, utc)["cos_zenith"]


def clear_sky_uvi(lat: float, lon: float, utc: datetime, elevation_m: float,
                  ozone_du: float = 260.0, altitude_gain_per_km: float = 0.06) -> float:
    mu = cos_zenith(lat, lon, utc)
    if mu <= 0.05:  # sun at the horizon: formula not meaningful, UVI ~ 0
        return 0.0
    doy = utc.timetuple().tm_yday
    sun_distance = 1 + 0.033 * math.cos(2 * math.pi * (doy - 3) / 365)
    altitude = 1 + altitude_gain_per_km * max(elevation_m, 0) / 1000
    return 12.5 * mu ** 2.42 * (ozone_du / 300) ** -1.23 * altitude * sun_distance


def local_to_utc(local_iso: str, utc_offset_seconds: int) -> datetime:
    """Open-Meteo returns naive local times; utc_offset_seconds comes in the same response."""
    return (datetime.fromisoformat(local_iso) - timedelta(seconds=utc_offset_seconds)).replace(tzinfo=timezone.utc)
