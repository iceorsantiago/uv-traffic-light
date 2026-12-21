import secrets
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import RefreshToken, User
from app.services import auth as svc

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=svc.MAX_PASSWORD)
    display_name: str = Field(min_length=1, max_length=60)


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=svc.MAX_PASSWORD)


class RefreshIn(BaseModel):
    refresh_token: str


def secret_for(app) -> str:
    s = get_settings().jwt_secret
    if s:
        return s
    if not hasattr(app.state, "ephemeral_jwt_secret"):
        app.state.ephemeral_jwt_secret = secrets.token_urlsafe(48)
    return app.state.ephemeral_jwt_secret


def throttle_for(request: Request) -> svc.LoginThrottle:
    if not hasattr(request.app.state, "login_throttle"):
        request.app.state.login_throttle = svc.LoginThrottle()
    return request.app.state.login_throttle


def user_out(u: User) -> dict:
    return {"id": u.id, "email": u.email, "display_name": u.display_name}


def issue(request: Request, db: Session, user: User) -> dict:
    s, secret = get_settings(), secret_for(request.app)
    access, _, _ = svc.make_token(secret, user.id, "access", timedelta(minutes=s.access_token_minutes))
    refresh, jti, exp = svc.make_token(secret, user.id, "refresh", timedelta(days=s.refresh_token_days))
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=exp))
    db.commit()
    return {"access_token": access, "refresh_token": refresh, "token_type": "bearer",
            "expires_in": s.access_token_minutes * 60, "user": user_out(user)}


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    hdr = {"WWW-Authenticate": "Bearer"}
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "missing bearer token", headers=hdr)
    try:
        claims = svc.read_token(secret_for(request.app), token, "access")
    except svc.TokenError:
        raise HTTPException(401, "invalid or expired token", headers=hdr)
    user = db.get(User, int(claims["sub"]))
    if user is None:
        raise HTTPException(401, "account no longer exists", headers=hdr)
    return user


@router.post("/register", status_code=201)
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    email = svc.normalize_email(body.email)
    if not svc.valid_email(email):
        raise HTTPException(422, "invalid email")
    if len(body.password) < svc.MIN_PASSWORD:
        raise HTTPException(422, f"password must have at least {svc.MIN_PASSWORD} characters")
    name = body.display_name.strip()
    if not name:
        raise HTTPException(422, "name is required")
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(409, "email already registered")
    user = User(email=email, display_name=name, password_hash=svc.hash_password(body.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "email already registered")
    return issue(request, db, user)


@router.post("/login")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    email = svc.normalize_email(body.email)
    throttle = throttle_for(request)
    if throttle.locked(email):
        raise HTTPException(429, "too many attempts, try again in a few minutes")
    user = db.scalar(select(User).where(User.email == email))
    ok = svc.verify_password(body.password, user.password_hash if user else svc.DUMMY_HASH)
    if not user or not ok:
        throttle.fail(email)
        raise HTTPException(401, "incorrect email or password")
    throttle.ok(email)
    return issue(request, db, user)


@router.post("/refresh")
def refresh(body: RefreshIn, request: Request, db: Session = Depends(get_db)):
    """Rotation: each refresh token works once; presenting a used one revokes all of that user's sessions."""
    try:
        claims = svc.read_token(secret_for(request.app), body.refresh_token, "refresh")
    except svc.TokenError:
        raise HTTPException(401, "invalid or expired token")
    row = db.get(RefreshToken, claims["jti"])
    if row is None:
        raise HTTPException(401, "invalid or expired token")
    if row.revoked:
        for r in db.scalars(select(RefreshToken).where(RefreshToken.user_id == row.user_id)):
            r.revoked = True
        db.commit()
        raise HTTPException(401, "token reuse detected, sign in again")
    user = db.get(User, row.user_id)
    if user is None:
        raise HTTPException(401, "account no longer exists")
    row.revoked = True
    db.commit()
    return issue(request, db, user)


@router.post("/logout", status_code=204)
def logout(body: RefreshIn, request: Request, db: Session = Depends(get_db)):
    try:
        claims = svc.read_token(secret_for(request.app), body.refresh_token, "refresh")
    except svc.TokenError:
        return
    row = db.get(RefreshToken, claims["jti"])
    if row:
        row.revoked = True
        db.commit()


@router.get("/me")
def me(user: User = Depends(current_user)):
    return user_out(user)


@router.delete("/me", status_code=204)
def delete_account(user: User = Depends(current_user), db: Session = Depends(get_db)):
    for r in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user.id)):
        db.delete(r)
    db.delete(user)
    db.commit()
