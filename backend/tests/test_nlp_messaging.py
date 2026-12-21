import pytest

from app.config import get_settings
from app.services import nlp
from app.services.messaging import COMMANDS, SMS_LIMIT, handle_message
from tests.conftest import make_snapshot

S = get_settings()


@pytest.mark.parametrize("typo,expected", [
    ("UB", "uv"), ("uv", "uv"), ("VU", "uv"), ("UVV", "uv"), ("hroa", "hora"), ("Horra", "hora"),
    ("aiuda", "ayuda"), ("ayudaa", "ayuda"),
])
def test_typos_are_corrected(typo, expected):
    assert nlp.match(typo, COMMANDS) == expected


@pytest.mark.parametrize("junk", ["", "xyz", "U", "pizza quiero"])
def test_garbage_is_not_matched(junk):
    first = junk.split()[0] if junk else ""
    assert nlp.match(first, COMMANDS) is None


def test_adjacent_key_cheaper_than_random_substitution():
    assert nlp.distance("ub", "uv") < nlp.distance("uz", "uv")


def test_gsm_safe_strips_accents():
    out = nlp.to_gsm_safe("Mañana está nublado: protección")
    assert out.isascii() and "Manana" in out


def reply(db, text, phone="+593991112222", snap=None):
    return handle_message(text, phone, snap or make_snapshot(), db, S)


def test_uv_reply_fits_one_sms_and_is_ascii(db):
    r = reply(db, "UV")
    assert len(r) <= SMS_LIMIT and r.isascii()
    assert "ROJO" in r and "9.7" in r


def test_misspelled_uv_still_answers(db):
    assert "ROJO" in reply(db, "UB")


def test_unknown_text_defaults_to_uv_with_hint(db):
    r = reply(db, "pizza")
    assert "ROJO" in r and "AYUDA" in r


def test_greeting_is_not_mistaken_for_hora(db):
    assert "ROJO" in reply(db, "hola")


def test_profile_personalises_reply_under_limit(db):
    reply(db, "CULTIVO maiz")
    reply(db, "ETAPA floracion")
    reply(db, "PIEL 2")
    r = reply(db, "uv")
    assert len(r) <= SMS_LIMIT
    assert "Maiz" in r and "Piel 2" in r


def test_crop_typo_in_setting(db):
    assert "Maiz" in reply(db, "cultivo mais")


def test_hora_lists_best_and_worst(db):
    r = reply(db, "hora", snap=make_snapshot(hour=6))
    assert "Mejor" in r and len(r) <= SMS_LIMIT


def test_kichwa_hidden_until_reviewed(db):
    assert "no disponible" in reply(db, "IDIOMA KI")
    assert "ROJO" in reply(db, "UV") and "Ama" not in reply(db, "UV")


def test_kichwa_draft_reply(db, monkeypatch):
    monkeypatch.setattr(S, "enable_kichwa", True)
    reply(db, "IDIOMA KI")
    r = reply(db, "UV")
    assert "ROJO" in r and "Ama" in r


def test_alert_optin_stores_phone_only_while_active(db):
    from app.models import Farmer
    reply(db, "ALERTA SI")
    f = db.query(Farmer).one()
    assert f.alerts and f.alert_phone
    reply(db, "ALERTA NO")
    db.refresh(f)
    assert not f.alerts and f.alert_phone is None


def test_phone_is_hashed_not_stored(db):
    from app.models import Farmer
    reply(db, "PIEL 3", phone="+593 99 111 2222")
    f = db.query(Farmer).one()
    assert "593" not in f.phone_hash and len(f.phone_hash) == 64
