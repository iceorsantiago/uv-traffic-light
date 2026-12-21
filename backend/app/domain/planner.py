"""Best-hours planner: group hourly UV into contiguous traffic-light windows."""
from dataclasses import dataclass

from app.domain.classification import classify


@dataclass
class Window:
    start: str  # "HH:MM"
    end: str  # "HH:MM" (exclusive end of the last hour)
    light: str
    peak_uvi: float


def _hhmm(iso: str) -> str:
    return iso[11:16]


def _end(iso: str) -> str:
    hour = int(iso[11:13]) + 1
    return f"{hour:02d}:00" if hour < 24 else "24:00"


def build_windows(hours: list[dict]) -> list[Window]:
    """hours: [{'time': ISO, 'uvi': float}], daylight hours only (uvi >= 0.5)."""
    windows: list[Window] = []
    for h in hours:
        if h["uvi"] < 0.5:
            continue
        light = classify(h["uvi"]).light
        contiguous = (
            windows
            and windows[-1].light == light
            and windows[-1].end == _hhmm(h["time"])
        )
        if contiguous:
            windows[-1].end = _end(h["time"])
            windows[-1].peak_uvi = max(windows[-1].peak_uvi, h["uvi"])
        else:
            windows.append(Window(_hhmm(h["time"]), _end(h["time"]), light, h["uvi"]))
    return windows


def safe_windows(windows: list[Window]) -> list[Window]:
    """Windows suitable for prolonged outdoor work (green/yellow-low are 'green')."""
    return [w for w in windows if w.light == "green"]
