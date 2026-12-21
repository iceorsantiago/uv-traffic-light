"""Generate contract/contract-fixtures.json from the Python domain logic.

The mobile app re-implements classification, burn time, the hour planner and the
crop advice in TypeScript so it can work offline. Both test suites (pytest here,
Jest in mobile/) check their implementation against this one file, so the two
ports cannot drift silently.

Regenerate after any domain change:  python backend/tests/gen_contract_fixtures.py
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.domain.advice import HEALTH_ES, STAGE_KEYS, agro_advice, knowledge  # noqa: E402
from app.domain.classification import LEVELS, LIGHTS, classify  # noqa: E402
from app.domain.clearsky import solar_geometry  # noqa: E402
from app.domain.exposure import MED_J_M2, minutes_to_burn  # noqa: E402
from app.domain.planner import build_windows  # noqa: E402

OUT = ROOT / "contract" / "contract-fixtures.json"

# Boundary values from the mobile plan (section 4.2) plus a few interior points.
UVI_CASES = [0, 0.4, 0.5, 1, 2.9, 2.95, 3, 4.5, 5.9, 5.95, 6, 6.5, 7.9, 7.95, 8, 9.7, 10.9, 10.95, 11, 14.2, 16.4]

# Sun position cases (S-02): campus latitude/longitude at instants spread over a day and over the year.
SUN_POINT = (0.4167, -78.2)
SUN_INSTANTS = [
    "2026-03-20T10:00", "2026-03-20T16:30", "2026-03-20T17:30", "2026-03-20T23:00",
    "2026-06-21T11:00", "2026-06-21T16:00", "2026-10-21T11:00", "2026-10-21T17:00", "2026-12-21T18:30",
]


def sun_cases() -> list[dict]:
    from datetime import datetime, timezone
    out = []
    for iso in SUN_INSTANTS:
        g = solar_geometry(*SUN_POINT, datetime.fromisoformat(iso).replace(tzinfo=timezone.utc))
        out.append({"utc": iso, "lat": SUN_POINT[0], "lon": SUN_POINT[1],
                    "elevation_deg": round(g["elevation_deg"], 3), "hour_angle_deg": round(g["hour_angle_deg"], 3)})
    return out


DAY_CURVE = [0, 0, 0, 0, 0, 0, 0, 0.45, 2.2, 4.5, 7.15, 9.05, 9.7, 8.75, 4.5, 1.95, 2.5, 1.7, 0.35, 0, 0, 0, 0, 0]
GAPPY_CURVE = [0, 0, 0, 0, 0, 0, 0.5, 1.0, 3.0, 3.0, 0.2, 0.2, 8.0, 8.0, 8.0, 2.9, 0.5, 0.5, 0, 0, 0, 0, 0, 0.6]


def hours(curve: list[float]) -> list[dict]:
    return [{"time": f"2026-10-20T{h:02d}:00", "uvi": v} for h, v in enumerate(curve)]


def build() -> dict:
    kb = knowledge()
    sample_uvi = {"green": 1.0, "yellow": 5.0, "red": 9.0}  # 6.0 is already red (D-01)
    return {
        "levels": [
            {"key": lv.key, "name": lv.name_es, "hex": lv.hex, "who_color": lv.who_color, "light": lv.light}
            for lv in LEVELS
        ],
        # One table for the semaforo colour, word and risk headline (D-03, C-03)
        "lights": {k: {"es": v.es, "hex": v.hex, "headline": v.headline} for k, v in LIGHTS.items()},
        "sun": sun_cases(),
        "classification": [
            {"uvi": u, "key": classify(u).key, "light": classify(u).light} for u in UVI_CASES
        ],
        "exposure": [
            {"uvi": u, "skin": t, "minutes": minutes_to_burn(u, t)}
            for u in (0.5, 1, 3, 5.5, 8, 9.7, 11, 14.2)
            for t in MED_J_M2
        ],
        "health_advice": HEALTH_ES,
        "planner": [
            {
                "name": name,
                "hours": hours(curve),
                "windows": [
                    {"start": w.start, "end": w.end, "light": w.light, "peak_uvi": w.peak_uvi}
                    for w in build_windows(hours(curve))
                ],
            }
            for name, curve in (("typical_day", DAY_CURVE), ("gappy_day", GAPPY_CURVE))
        ],
        "agro": [
            {"crop": c, "stage": s, "uvi": u, "expected": agro_advice(u, c, s)}
            for c in kb["crops"]
            for s in STAGE_KEYS
            for u in sample_uvi.values()
        ],
    }


if __name__ == "__main__":
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps(build(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)}")
