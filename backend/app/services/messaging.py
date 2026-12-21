"""Channel-independent message handler (SMS, WhatsApp, simulator, ESP32 gateway).

Every gateway calls handle_message(); replies are GSM-7 safe and <= 160 chars.
"""
import hashlib
import hmac

from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.domain.advice import knowledge
from app.domain.classification import LIGHT_ES, classify
from app.domain.exposure import MED_J_M2, minutes_to_burn
from app.domain.planner import build_windows
from app.models import Farmer
from app.services import nlp
from app.services.uv_provider import UVSnapshot

SMS_LIMIT = 160

COMMANDS = {
    "uv": "uv", "uvi": "uv", "sol": "uv", "indice": "uv",
    # Greetings are exact aliases: otherwise "hola" would fuzzy-match "hora".
    "hola": "uv", "buenas": "uv", "buenos": "uv", "buen": "uv",
    "hora": "hora", "horas": "hora", "horario": "hora",
    "ayuda": "ayuda", "help": "ayuda",
    "cultivo": "cultivo", "etapa": "etapa", "piel": "piel",
    "idioma": "idioma", "alerta": "alerta", "alertas": "alerta",
}

CROP_WORDS = {
    "maiz": "maize", "choclo": "maize", "frejol": "beans",
    "tomate": "tomato", "aguacate": "avocado", "palta": "avocado",
    "cana": "sugarcane",
}
STAGE_WORDS = {
    "siembra": "seedling", "plantula": "seedling", "crecimiento": "vegetative",
    "floracion": "flowering", "flor": "flowering", "cosecha": "harvest",
    "fruto": "harvest",
}

SHORT_AGRO = {
    "seedling": {"green": "Siembre hoy", "yellow": "Trasplante en la tarde", "red": "No trasplante al mediodia"},
    "vegetative": {"green": "Labores normales", "yellow": "Labore en la manana", "red": "Labore antes 10h/despues 15h"},
    "flowering": {"green": "Labores normales", "yellow": "Sin agroquimicos al mediodia", "red": "No aplique agroquimicos al mediodia"},
    "harvest": {"green": "Coseche hoy", "yellow": "Coseche temprano", "red": "Coseche antes 10h/despues 15h"},
}
# Per WHO level (not per colour): the red headline now starts at "alto", where WHO says reduce, not avoid.
SHORT_HEALTH = {
    "low": "Sin riesgo.",
    "moderate": "Sombrero y FPS 30+.",
    "high": "Reduzca el sol 10-16h. FPS 30+.",
    "very_high": "Evite sol 10-16h. FPS 50+.",
    "extreme": "Evite el sol 10-16h. FPS 50+.",
}

QU_LIGHT = {"green": "UV {v} VERDE: Alli. Sombrerota churakuy.",
            "yellow": "UV {v} AMARILLO: Cuidakuy. Sombrero, protector solar.",
            "red": "UV {v} ROJO: Ama intipi puriychu 10-16 horakama. Sombrero."}  # DRAFT, unreviewed

HELP_ES = "UV=indice ahora. HORA=mejores horas. CULTIVO maiz. ETAPA floracion. PIEL 1-6. IDIOMA KI. ALERTA SI/NO"


def hash_phone(phone: str, secret: str) -> str:
    digits = "".join(ch for ch in phone if ch.isdigit())
    return hmac.new(secret.encode(), digits.encode(), hashlib.sha256).hexdigest()


def fit(parts: list[str], limit: int = SMS_LIMIT) -> str:
    """Join parts by priority, dropping the least important (last) until it fits."""
    parts = [nlp.to_gsm_safe(p) for p in parts if p]
    while parts and len(" ".join(parts)) > limit:
        parts.pop()
    text = " ".join(parts)
    return text[:limit]


def uv_reply(snap: UVSnapshot, farmer: Farmer | None) -> str:
    lvl = classify(snap.uvi)
    if farmer and farmer.lang == "ki" and get_settings().enable_kichwa:
        return fit([QU_LIGHT[lvl.light].format(v=f"{snap.uvi:.0f}")])
    head = f"UV {snap.uvi:.1f} {LIGHT_ES[lvl.light]} ({lvl.name_es})."
    parts = [head, SHORT_HEALTH[lvl.key]]
    if farmer and farmer.crop and farmer.stage:
        kb = knowledge()
        parts.append(f"{kb['crops'][farmer.crop]['es']}: {SHORT_AGRO[farmer.stage][lvl.light]}.")
    if farmer and farmer.skin_type:
        m = minutes_to_burn(snap.uvi, farmer.skin_type)
        if m is not None:
            parts.append(f"Piel {farmer.skin_type}: quema en {m} min.")
    if snap.stale:
        parts.append("(dato no actual)")
    return fit(parts)


def hora_reply(snap: UVSnapshot) -> str:
    now_h = int(snap.time[11:13])
    upcoming = [h for h in snap.hourly if int(h["time"][11:13]) >= now_h]
    wins = build_windows(upcoming)
    if not wins:
        return fit(["Sin sol util ahora. Mañana revise de nuevo."])
    green = [w for w in wins if w.light == "green"]
    red = [w for w in wins if w.light == "red"]
    parts = []
    if green:
        parts.append("Mejor: " + ", ".join(f"{w.start}-{w.end}" for w in green[:2]) + ".")
    if red:
        parts.append(f"Evite {red[0].start}-{red[-1].end}.")
    if not parts:
        parts.append("Use proteccion todo el dia, sin horas verdes.")
    return fit(parts)


def _get_or_create(db: Session, phone_hash: str) -> Farmer:
    farmer = db.get(Farmer, phone_hash)
    if not farmer:
        farmer = Farmer(phone_hash=phone_hash)
        db.add(farmer)
    return farmer


def handle_message(text: str, phone: str, snap: UVSnapshot, db: Session, settings: Settings) -> str:
    ph = hash_phone(phone, settings.phone_hash_secret)
    farmer = db.get(Farmer, ph)
    tokens = nlp.normalize(text).split()
    cmd = nlp.match(tokens[0], COMMANDS) if tokens else None
    arg = tokens[1] if len(tokens) > 1 else ""

    if cmd == "hora":
        return hora_reply(snap)
    if cmd == "ayuda":
        return fit([HELP_ES])
    if cmd in ("cultivo", "etapa", "piel", "idioma", "alerta"):
        farmer = _get_or_create(db, ph)
        reply = _apply_setting(cmd, arg, farmer, phone)
        db.commit()
        return fit([reply])
    # Default (also for unrecognised text): always answer with the UV reading.
    reply = uv_reply(snap, farmer)
    if cmd is None and tokens:
        reply = fit([reply, "AYUDA=comandos"])
    return reply


def _apply_setting(cmd: str, arg: str, farmer: Farmer, phone: str) -> str:
    if cmd == "cultivo":
        crop = nlp.match(arg, CROP_WORDS)
        if not crop:
            return "Cultivos: maiz, frejol, tomate, aguacate, cana."
        farmer.crop = crop
        return f"Cultivo: {knowledge()['crops'][crop]['es']}. Falta ETAPA." if not farmer.stage else f"Cultivo: {knowledge()['crops'][crop]['es']}."
    if cmd == "etapa":
        stage = nlp.match(arg, STAGE_WORDS)
        if not stage:
            return "Etapas: siembra, crecimiento, floracion, cosecha."
        farmer.stage = stage
        return f"Etapa: {knowledge()['stages'][stage]['es']}."
    if cmd == "piel":
        if arg.isdigit() and int(arg) in MED_J_M2:
            farmer.skin_type = int(arg)
            return f"Piel tipo {arg} guardada."
        return "PIEL 1 a 6 (1=muy clara, 6=oscura)."
    if cmd == "idioma":
        lang = {"ki": "ki", "kichwa": "ki", "es": "es", "espanol": "es"}.get(arg)
        if not lang:
            return "IDIOMA ES o IDIOMA KI." if get_settings().enable_kichwa else "IDIOMA ES."
        if lang == "ki" and not get_settings().enable_kichwa:
            return "Kichwa aun no disponible (en revision). Idioma: Espanol."
        farmer.lang = lang
        return "Idioma: Kichwa (borrador)." if lang == "ki" else "Idioma: Espanol."
    # alerta
    on = {"si": True, "on": True, "no": False, "off": False}.get(arg)
    if on is None:
        return "ALERTA SI o ALERTA NO."
    farmer.alerts = on
    farmer.alert_phone = phone if on else None  # raw number kept ONLY while opted in
    return "Alertas activadas." if on else "Alertas desactivadas."
