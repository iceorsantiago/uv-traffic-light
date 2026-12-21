"""Opt-in alerts. The core architecture is PULL (on demand, no mass SMS cost);
alerts are an opt-in extra over free/cheap channels (in-app + WhatsApp), only
when the traffic-light level RISES, to avoid spam.
"""
import logging
from datetime import datetime, timezone

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings
from app.domain.classification import LIGHT_ES, LIGHT_RANK, classify
from app.models import AlertEvent, Farmer, Outbox
from app.services.messaging import hash_phone, uv_reply
from app.services.uv_provider import UVSnapshot

log = logging.getLogger("alerts")
RANK = LIGHT_RANK  # single source of truth: same ranking as the semaforo (D-03)


def _send_whatsapp(settings: Settings, phone: str, body: str) -> bool:
    if not (settings.twilio_account_sid and settings.twilio_auth_token):
        return False
    url = f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}/Messages.json"
    to = phone if phone.startswith("whatsapp:") else f"whatsapp:+{''.join(c for c in phone if c.isdigit())}"
    try:
        r = httpx.post(
            url,
            data={"From": settings.twilio_whatsapp_from, "To": to, "Body": body},
            auth=(settings.twilio_account_sid, settings.twilio_auth_token),
            timeout=10,
        )
        return r.status_code < 300
    except httpx.HTTPError:
        log.warning("twilio send failed")
        return False


def check_and_dispatch(snap: UVSnapshot, db: Session, settings: Settings) -> AlertEvent | None:
    """Create an alert (and notify opted-in users) if the light level rose today."""
    lvl = classify(snap.uvi)
    last = db.scalars(select(AlertEvent).order_by(AlertEvent.id.desc()).limit(1)).first()
    today = datetime.now(timezone.utc).date()
    prev = RANK[last.light] if last and last.created_at.date() == today else 0
    cur = RANK[lvl.light]
    if cur < prev:
        # Record the drop so a later rise alerts again (no notifications sent).
        db.add(AlertEvent(light=lvl.light, uvi=snap.uvi, message=f"UV bajo a {LIGHT_ES[lvl.light]}"))
        db.commit()
        return None
    if cur == prev or lvl.light == "green":
        return None
    msg = f"Alerta UV {snap.uvi:.1f} {LIGHT_ES[lvl.light]}. {lvl.name_es}."
    event = AlertEvent(light=lvl.light, uvi=snap.uvi, message=msg)
    db.add(event)
    for f in db.scalars(select(Farmer).where(Farmer.alerts.is_(True))):
        if cur < RANK[f.alert_threshold] or not f.alert_phone:
            continue
        body = uv_reply(snap, f)
        via = "whatsapp" if _send_whatsapp(settings, f.alert_phone, body) else "outbox"
        db.add(Outbox(phone_hash=hash_phone(f.alert_phone, settings.phone_hash_secret), body=body, delivered_via=via))
    db.commit()
    return event
