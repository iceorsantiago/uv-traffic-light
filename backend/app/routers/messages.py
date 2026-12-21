import base64
import hashlib
import hmac
from xml.sax.saxutils import escape

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import PlainTextResponse, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.deps import get_uv
from app.models import AlertEvent, Outbox
from app.ratelimit import limit
from app.services.messaging import handle_message, hash_phone
from app.services.uv_provider import CachedUV, UVUnavailable

router = APIRouter()


def _reply(text: str, phone: str, uv: CachedUV, db: Session, s: Settings) -> str:
    try:
        snap = uv.get()
    except UVUnavailable:
        return "UV no disponible ahora. Intente en unos minutos."
    return handle_message(text, phone, snap, db, s)


class SimIn(BaseModel):
    phone: str = Field(min_length=7, max_length=20)
    text: str = Field(max_length=500)


@router.post("/api/messages/simulate", dependencies=[Depends(limit("sim_limiter"))])
def simulate(body: SimIn, db: Session = Depends(get_db), uv: CachedUV = Depends(get_uv),
             s: Settings = Depends(get_settings)):
    reply = _reply(body.text, body.phone, uv, db, s)
    return {"reply": reply, "chars": len(reply)}


class GatewayIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    sender: str = Field(alias="from", min_length=7, max_length=20)
    body: str = Field(max_length=500)


@router.post("/api/gateway/sms")
def esp32_gateway(msg: GatewayIn, x_gateway_token: str = Header(default=""), db: Session = Depends(get_db),
                  uv: CachedUV = Depends(get_uv), s: Settings = Depends(get_settings)):
    """Endpoint the production ESP32 + SIM800L gateway would call (same logic as Twilio)."""
    if s.gateway_token and not hmac.compare_digest(x_gateway_token, s.gateway_token):
        raise HTTPException(401, "bad gateway token")
    return {"reply": _reply(msg.body, msg.sender, uv, db, s)}


def _valid_twilio_signature(s: Settings, url: str, params: dict, signature: str) -> bool:
    data = url + "".join(k + params[k] for k in sorted(params))
    digest = hmac.new(s.twilio_auth_token.encode(), data.encode(), hashlib.sha1).digest()
    return hmac.compare_digest(base64.b64encode(digest).decode(), signature)


async def _twilio_reply(request: Request, db: Session, uv: CachedUV, s: Settings) -> Response:
    form = {k: str(v) for k, v in (await request.form()).items()}
    if s.twilio_auth_token:
        base = s.effective_public_base_url
        url = (base + request.url.path) if base else str(request.url)
        if not _valid_twilio_signature(s, url, form, request.headers.get("X-Twilio-Signature", "")):
            raise HTTPException(403, "invalid Twilio signature")
    reply = _reply(form.get("Body", ""), form.get("From", "unknown0000000"), uv, db, s)
    xml = f'<?xml version="1.0" encoding="UTF-8"?><Response><Message>{escape(reply)}</Message></Response>'
    return Response(content=xml, media_type="application/xml")


# One handler, three paths: /webhooks/twilio (original), /api/sms/twilio (documented in the gateway guide)
# and /api/sms/process (the path the Twilio sandbox was first configured with).
@router.post("/webhooks/twilio")
@router.post("/api/sms/twilio")
@router.post("/api/sms/process")
async def twilio_webhook(request: Request, db: Session = Depends(get_db), uv: CachedUV = Depends(get_uv),
                         s: Settings = Depends(get_settings)):
    return await _twilio_reply(request, db, uv, s)


@router.post("/api/sms/esp32")
async def esp32_sms(request: Request, token: str = "", x_gateway_token: str = Header(default=""),
                    db: Session = Depends(get_db), uv: CachedUV = Depends(get_uv),
                    s: Settings = Depends(get_settings)):
    """ESP32 + SIM800L gateway: form-encoded From/Body in, plain-text reply (<= 160 chars, GSM-7) out.

    The firmware cannot easily set headers, so the token may also come as ?token=.
    """
    if s.gateway_token and not hmac.compare_digest(x_gateway_token or token, s.gateway_token):
        raise HTTPException(401, "bad gateway token")
    form = {k: str(v) for k, v in (await request.form()).items()}
    reply = _reply(form.get("Body", ""), form.get("From", "unknown0000000"), uv, db, s)
    return PlainTextResponse(reply)


@router.get("/api/alerts/latest")
def latest_alerts(since_id: int = 0, db: Session = Depends(get_db)):
    rows = db.scalars(
        select(AlertEvent).where(AlertEvent.id > since_id).order_by(AlertEvent.id.desc()).limit(10)
    ).all()
    return [{"id": r.id, "light": r.light, "uvi": r.uvi, "message": r.message,
             "created_at": r.created_at.isoformat()} for r in rows]


@router.get("/api/simulator/outbox")
def outbox(phone: str, since_id: int = 0, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    ph = hash_phone(phone, s.phone_hash_secret)
    rows = db.scalars(
        select(Outbox).where(Outbox.phone_hash == ph, Outbox.id > since_id).order_by(Outbox.id)
    ).all()
    return [{"id": r.id, "body": r.body, "via": r.delivered_via} for r in rows]
