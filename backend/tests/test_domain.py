import pytest

from app.domain.advice import agro_advice, health_advice
from app.domain.classification import classify
from app.domain.exposure import minutes_to_burn
from app.domain.planner import build_windows


@pytest.mark.parametrize("uvi,key,light", [
    (0, "low", "green"), (2.9, "low", "green"), (3, "moderate", "yellow"), (5.9, "moderate", "yellow"),
    (6, "high", "red"), (7.9, "high", "red"), (8, "very_high", "red"), (10.9, "very_high", "red"),
    (11, "extreme", "red"), (16, "extreme", "red"),
])
def test_who_boundaries(uvi, key, light):
    lv = classify(uvi)
    assert (lv.key, lv.light) == (key, light)


def test_negative_rejected():
    with pytest.raises(ValueError):
        classify(-1)


def test_minutes_to_burn_matches_formula():
    # type II, UVI 10: 250 / (10 * 0.025) = 1000 s = 16 min
    assert minutes_to_burn(10, 2) == 16
    assert minutes_to_burn(10, 1) < minutes_to_burn(10, 6)
    assert minutes_to_burn(0.5, 2) is None


def test_burn_time_decreases_with_uvi():
    assert minutes_to_burn(11, 3) < minutes_to_burn(5, 3)


def test_windows_group_contiguous_lights(snap):
    wins = build_windows(snap.hourly)
    lights = [w.light for w in wins]
    assert lights[0] == "green" and "red" in lights
    red = [w for w in wins if w.light == "red"][0]
    assert red.start == "10:00" and red.peak_uvi == 9.7  # 7.15 at 10:00 is WHO high = red since D-01


def test_agro_rules_vary_with_light():
    green = agro_advice(1, "maize", "vegetative")
    red = agro_advice(10, "maize", "vegetative")
    assert green["advice"] != red["advice"]
    assert red["crop_note"] and not green["crop_note"]
    assert red["references"] and red["evidence"] == "heuristic"


def test_agro_unknown_inputs():
    with pytest.raises(ValueError):
        agro_advice(5, "banana", "harvest")
    assert "sombrero" in health_advice(5).lower()
