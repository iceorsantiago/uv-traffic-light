"""Compare handheld-meter / campus-station UV readings with Open-Meteo and the physical clear-sky correction.

Input CSV (UTF-8, header required), one row per reading, LOCAL time (America/Guayaquil):
    time,uvi_meter,sky            e.g.  2026-10-22T12:05,14.2,clear     (sky: clear | partly | overcast, optional)
Usage:
    python analysis/validate_uv.py readings.csv
Prints bias / RMSE / ratio for (a) raw Open-Meteo and (b) the corrected value the backend serves, and a suggested
UV_CALIBRATION_FACTOR (fitted on clear-sky rows only). Needs no third-party packages.
"""
import csv
import json
import math
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from app.domain.clearsky import clear_sky_uvi  # noqa: E402

LAT, LON = 0.4167, -78.2


def fetch_model(day0: str, day1: str) -> tuple[dict, float]:
    q = urllib.parse.urlencode({"latitude": LAT, "longitude": LON, "start_date": day0, "end_date": day1,
                                "hourly": "uv_index,uv_index_clear_sky", "timezone": "America/Guayaquil"})
    d = json.load(urllib.request.urlopen("https://historical-forecast-api.open-meteo.com/v1/forecast?" + q, timeout=60))
    h = d["hourly"]
    return {t: (u, c) for t, u, c in zip(h["time"], h["uv_index"], h["uv_index_clear_sky"])}, d["elevation"]


def main(path: str) -> None:
    rows = list(csv.DictReader(open(path, encoding="utf-8")))
    times = [datetime.fromisoformat(r["time"]) for r in rows]
    model, elev = fetch_model(min(times).date().isoformat(), max(times).date().isoformat())
    out = []
    for r, t in zip(rows, times):
        hr = t.replace(minute=0, second=0, microsecond=0).isoformat(timespec="minutes")
        if hr not in model or model[hr][0] is None:
            continue
        u, c = model[hr]
        utc = (t + timedelta(hours=5)).replace(tzinfo=timezone.utc)
        phys = clear_sky_uvi(LAT, LON, utc, elev)
        ratio = min(u / c, 1.0) if c and c > 0.05 else 1.0
        out.append({"meter": float(r["uvi_meter"]), "raw": u, "corr": max(u, phys * ratio), "phys": phys,
                    "clear": (r.get("sky") or "").strip().lower() == "clear"})
    if not out:
        sys.exit("No readings overlap model data (check the time column).")

    def stats(name: str, key: str, subset: list[dict]) -> None:
        if not subset:
            return
        e = [x[key] - x["meter"] for x in subset]
        ratio = sum(x["meter"] for x in subset) / max(sum(x[key] for x in subset), 1e-9)
        print(f"{name:<26} n={len(subset):<3} bias={sum(e)/len(e):+6.2f}  RMSE={math.sqrt(sum(v*v for v in e)/len(e)):5.2f}  meter/estimate={ratio:5.2f}")

    print("== All readings ==")
    stats("Open-Meteo raw", "raw", out)
    stats("Corrected (served)", "corr", out)
    clear = [x for x in out if x["clear"]]
    print("== Clear-sky readings only ==")
    stats("Physical clear-sky", "phys", clear)
    if clear:
        f = sum(x["meter"] for x in clear) / sum(x["phys"] for x in clear)
        print(f"\nSuggested UV_CALIBRATION_FACTOR = {f:.2f}  (1.00 = physical estimate already matches the meter)")
        print("If the meter reads LOWER than the raw model, set UV_CORRECTION=none instead.")


if __name__ == "__main__":
    main(sys.argv[1]) if len(sys.argv) == 2 else sys.exit(__doc__)
