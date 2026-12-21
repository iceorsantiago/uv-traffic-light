"""UV index classification (WHO scale) and traffic-light mapping.

WHO/WMO/UNEP/ICNIRP (2002), Global Solar UV Index: A Practical Guide.
The WHO scale has five categories; the headline "semaforo" groups them
into three colors so it can be read without technical knowledge (RF-02).

Decision D-01 (project decision log): the headline turns RED from UVI 6 (WHO "high").
At UVI 6-7.9 a skin type 3 burns in about 30 minutes, so showing yellow said "relax".
Hybrid display (D-02): 3-colour headline + the 5-level WHO bar underneath.
Everything that shows a colour, a risk word or an alert reads it from this module (D-03):
the PWA and the native app are checked against it through contract/contract-fixtures.json.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class UVLevel:
    key: str  # WHO category
    name_es: str
    name_qu: str  # Kichwa draft, NOT reviewed by a native speaker
    who_color: str  # official WHO color name
    hex: str
    light: str  # headline traffic-light color: green | yellow | red


LEVELS = [
    UVLevel("low", "Bajo", "Pishi", "green", "#299501", "green"),
    UVLevel("moderate", "Moderado", "Chawpi", "yellow", "#F7E400", "yellow"),
    UVLevel("high", "Alto", "Sinchi", "orange", "#F95901", "red"),
    UVLevel("very_high", "Muy alto", "Ashtawan sinchi", "red", "#D90011", "red"),
    UVLevel("extreme", "Extremo", "Ashtawan sinchi", "violet", "#6B49C8", "red"),
]



@dataclass(frozen=True)
class LightInfo:
    """One row per traffic-light colour: the ONLY place for its word, hex and risk headline."""
    key: str
    es: str  # word shown with the colour (never colour alone: accessibility)
    hex: str  # the single semaforo colour for this light (the WHO bar keeps its own 5 hexes)
    headline: str  # risk sentence under the number


LIGHTS: dict[str, LightInfo] = {
    "green": LightInfo("green", "VERDE", "#299501", "RIESGO BAJO: puede salir"),
    "yellow": LightInfo("yellow", "AMARILLO", "#F7B500", "PRECAUCIÓN: use protección"),
    "red": LightInfo("red", "ROJO", "#D90011", "RIESGO ALTO: proteja su piel"),
}
LIGHT_ES = {k: v.es for k, v in LIGHTS.items()}  # kept for existing imports
LIGHT_RANK = {"green": 0, "yellow": 1, "red": 2}


def classify(uvi: float) -> UVLevel:
    """Map a UV index to its WHO category (rounded to 1 decimal as published)."""
    if uvi < 0:
        raise ValueError("UV index cannot be negative")
    v = round(uvi, 1)
    if v < 3:
        return LEVELS[0]
    if v < 6:
        return LEVELS[1]
    if v < 8:
        return LEVELS[2]
    if v < 11:
        return LEVELS[3]
    return LEVELS[4]
