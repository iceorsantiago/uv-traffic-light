from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.database import get_db
from app.domain.advice import STAGE_KEYS, knowledge
from app.models import Farmer
from app.services.messaging import hash_phone

router = APIRouter(prefix="/api/farmers")

DEFAULT_PROFILE = {
    "crop": None, "stage": None, "skin_type": None, "lang": "es",
    "alerts": False, "alert_threshold": "red",
}


class ProfileIn(BaseModel):
    phone: str = Field(min_length=7, max_length=20)
    crop: str | None = None
    stage: str | None = None
    skin_type: int | None = Field(default=None, ge=1, le=6)
    lang: Literal["es", "ki"] = "es"
    alerts: bool = False
    alert_threshold: Literal["yellow", "red"] = "red"

    @field_validator("phone")
    @classmethod
    def digits(cls, v: str) -> str:
        d = "".join(c for c in v if c.isdigit())
        if not 7 <= len(d) <= 15:
            raise ValueError("invalid phone number")
        return v

    @field_validator("lang")
    @classmethod
    def lang_ok(cls, v):
        if v == "ki" and not get_settings().enable_kichwa:
            raise ValueError("Kichwa not available until reviewed")
        return v

    @field_validator("crop")
    @classmethod
    def crop_ok(cls, v):
        if v is not None and v not in knowledge()["crops"]:
            raise ValueError("unknown crop")
        return v

    @field_validator("stage")
    @classmethod
    def stage_ok(cls, v):
        if v is not None and v not in STAGE_KEYS:
            raise ValueError("unknown stage")
        return v


class LookupIn(BaseModel):
    phone: str = Field(min_length=7, max_length=20)


def _out(f: Farmer) -> dict:
    return {
        "crop": f.crop, "stage": f.stage, "skin_type": f.skin_type, "lang": f.lang,
        "alerts": f.alerts, "alert_threshold": f.alert_threshold,
    }


@router.put("")
def upsert(body: ProfileIn, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    ph = hash_phone(body.phone, s.phone_hash_secret)
    f = db.get(Farmer, ph) or Farmer(phone_hash=ph)
    f.crop, f.stage, f.skin_type = body.crop, body.stage, body.skin_type
    f.lang, f.alerts, f.alert_threshold = body.lang, body.alerts, body.alert_threshold
    f.alert_phone = body.phone if body.alerts else None  # minimal data: only while opted in
    db.add(f)
    db.commit()
    return _out(f)


@router.post("/lookup")
def lookup(body: LookupIn, db: Session = Depends(get_db), s: Settings = Depends(get_settings)):
    f = db.get(Farmer, hash_phone(body.phone, s.phone_hash_secret))
    return _out(f) if f else DEFAULT_PROFILE
