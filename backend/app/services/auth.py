"""Password hashing (scrypt) and signed tokens (JWS, HS256 via PyJWT)."""
import base64
import hashlib
import hmac
import os
import re
import secrets
import time
import uuid
from datetime import datetime, timedelta, timezone

import jwt

ISSUER = "semaforo-uv"
ALGORITHM = "HS256"
_N, _R, _P = 2**14, 8, 1
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")
MIN_PASSWORD, MAX_PASSWORD = 8, 128


def normalize_email(email: str) -> str:
    return email.strip().lower()


def valid_email(email: str) -> bool:
    return len(email) <= 254 and bool(EMAIL_RE.match(email))


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode()


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    h = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f"scrypt${_N}${_R}${_P}${_b64(salt)}${_b64(h)}"


def verify_password(password: str, stored: str) -> bool:
    try:
        _, n, r, p, salt, h = stored.split("$")
        calc = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), n=int(n), r=int(r), p=int(p), dklen=32)
        return hmac.compare_digest(calc, base64.b64decode(h))
    except (ValueError, TypeError):
        return False


# Verified when the account does not exist, so "unknown email" and "wrong password" take the same time.
DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


class TokenError(Exception):
    pass


def _now() -> datetime:
    return datetime.now(timezone.utc)


def make_token(secret: str, user_id: int, kind: str, ttl: timedelta) -> tuple[str, str, datetime]:
    jti = str(uuid.uuid4())
    exp = _now() + ttl
    payload = {"iss": ISSUER, "sub": str(user_id), "typ": kind, "jti": jti, "iat": int(_now().timestamp()), "exp": exp}
    return jwt.encode(payload, secret, algorithm=ALGORITHM), jti, exp


def read_token(secret: str, token: str, kind: str) -> dict:
    """Verifies signature, expiry, issuer and token type; the algorithm is pinned (no 'none', no switching)."""
    try:
        claims = jwt.decode(token, secret, algorithms=[ALGORITHM], issuer=ISSUER,
                            options={"require": ["exp", "sub", "jti", "typ", "iss"]})
    except jwt.PyJWTError as e:
        raise TokenError(str(e)) from e
    if claims["typ"] != kind:
        raise TokenError("wrong token type")
    return claims


class LoginThrottle:
    """Per-account lockout after repeated failures (in memory: resets on restart, enough for one instance)."""

    def __init__(self, max_failures: int = 5, lock_seconds: int = 300, clock=time.monotonic):
        self.max, self.lock, self.clock = max_failures, lock_seconds, clock
        self._fails: dict[str, tuple[int, float]] = {}

    def locked(self, key: str) -> bool:
        n, until = self._fails.get(key, (0, 0.0))
        return n >= self.max and self.clock() < until

    def fail(self, key: str) -> None:
        n, until = self._fails.get(key, (0, 0.0))
        if n >= self.max and self.clock() >= until:
            n = 0
        self._fails[key] = (n + 1, self.clock() + self.lock)
        if len(self._fails) > 5000:
            self._fails.pop(next(iter(self._fails)))

    def ok(self, key: str) -> None:
        self._fails.pop(key, None)
