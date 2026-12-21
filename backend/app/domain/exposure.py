"""Estimated time to sunburn for unprotected skin, by Fitzpatrick skin type.

time_min = MED / (UVI * 0.025 W/m2 * 60 s)

UVI is defined as erythemally weighted irradiance (W/m2) x 40, so
irradiance = UVI * 0.025 W/m2 (WHO et al., 2002). MED values are typical
literature ranges (Fitzpatrick, 1988; Sayre et al., 1981) and vary between
individuals: this is an educational ESTIMATE, not medical advice.
"""

# Minimal erythemal dose in J/m2 per Fitzpatrick type.
MED_J_M2 = {1: 200, 2: 250, 3: 350, 4: 450, 5: 600, 6: 1000}

SKIN_TYPES_ES = {
    1: "Muy clara (siempre se quema)",
    2: "Clara (se quema fácilmente)",
    3: "Media (a veces se quema)",
    4: "Morena clara (rara vez se quema)",
    5: "Morena (se quema poco, pero necesita protección)",
    6: "Oscura (se quema más lento, pero necesita protección)",
}

IRRADIANCE_PER_UVI = 0.025  # W/m2


def minutes_to_burn(uvi: float, skin_type: int) -> int | None:
    """Minutes of unprotected exposure before sunburn risk; None if UVI < 1."""
    if skin_type not in MED_J_M2:
        raise ValueError("skin_type must be 1..6")
    if uvi < 1:
        return None
    seconds = MED_J_M2[skin_type] / (uvi * IRRADIANCE_PER_UVI)
    return max(1, int(seconds // 60))


def all_skin_types(uvi: float) -> list[dict]:
    return [
        {
            "type": t,
            "description": SKIN_TYPES_ES[t],
            "minutes": minutes_to_burn(uvi, t),
        }
        for t in MED_J_M2
    ]
