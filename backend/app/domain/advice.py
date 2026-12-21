"""Health and agronomic advice. Health text follows WHO (2002) guidance."""
import json
from functools import lru_cache
from pathlib import Path

from app.domain.classification import classify

HEALTH_ES = {
    "low": "Sin protección necesaria para la mayoría. Use lentes si hay mucho brillo.",
    "moderate": "Busque sombra al mediodía. Use sombrero, lentes y protector FPS 30+.",
    "high": "Reduzca el sol al mediodía. Sombrero, lentes, camisa y protector FPS 30+ cada 2 h.",
    "very_high": "Evite el sol de 10:00 a 16:00. Protección total: sombrero, lentes, manga larga, FPS 50+.",
    "extreme": "Evite estar al aire libre de 10:00 a 16:00. Protección máxima y busque sombra siempre.",
}

STAGE_KEYS = ("seedling", "vegetative", "flowering", "harvest")


@lru_cache
def knowledge() -> dict:
    path = Path(__file__).resolve().parent.parent / "data" / "knowledge.json"
    return json.loads(path.read_text(encoding="utf-8"))


def health_advice(uvi: float) -> str:
    return HEALTH_ES[classify(uvi).key]


def agro_advice(uvi: float, crop: str, stage: str) -> dict:
    kb = knowledge()
    if crop not in kb["crops"]:
        raise ValueError(f"unknown crop: {crop}")
    if stage not in kb["stage_advice"]:
        raise ValueError(f"unknown stage: {stage}")
    light = classify(uvi).light
    rule = kb["stage_advice"][stage]
    return {
        "crop": kb["crops"][crop]["es"],
        "stage": kb["stages"][stage]["es"],
        "advice": rule[light],
        "crop_note": kb["crops"][crop]["note"] if light != "green" else None,
        "evidence": rule["evidence"],
        "review_status": kb["review"]["status"],
        "references": [kb["references"][r] for r in rule["refs"]],
    }
