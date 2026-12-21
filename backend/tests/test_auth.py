from datetime import timedelta

import jwt
import pytest

from app.config import get_settings
from app.models import User
from app.routers.auth import secret_for
from app.services import auth as svc

CRED = {"email": "Ana@Example.com", "password": "correct horse", "display_name": "Ana"}


def register(client, **over):
    return client.post("/api/auth/register", json={**CRED, **over})


def bearer(tok):
    return {"Authorization": f"Bearer {tok}"}


def test_password_hash_is_salted_and_verifies():
    a, b = svc.hash_password("secret-pass"), svc.hash_password("secret-pass")
    assert a != b and "secret-pass" not in a
    assert svc.verify_password("secret-pass", a) and not svc.verify_password("other", a)
    assert not svc.verify_password("x", "garbage")


def test_register_login_me(client):
    r = register(client)
    assert r.status_code == 201
    body = r.json()
    assert body["user"]["email"] == "ana@example.com" and "password" not in str(body)
    assert client.get("/api/auth/me", headers=bearer(body["access_token"])).json()["display_name"] == "Ana"
    lg = client.post("/api/auth/login", json={"email": " ANA@example.com ", "password": CRED["password"]})
    assert lg.status_code == 200 and lg.json()["access_token"]


def test_password_is_not_stored_in_clear(client, db):
    register(client)
    assert CRED["password"] not in db.query(User).one().password_hash


@pytest.mark.parametrize("over", [
    {"email": "nope"}, {"password": "short"}, {"display_name": "  "}, {"password": "x" * 200},
])
def test_register_validation(client, over):
    assert register(client, **over).status_code == 422


def test_duplicate_email_conflict(client):
    register(client)
    assert register(client, email="ana@example.com").status_code == 409


def test_login_failures_are_generic(client):
    register(client)
    a = client.post("/api/auth/login", json={"email": "ana@example.com", "password": "wrong-pass"})
    b = client.post("/api/auth/login", json={"email": "who@example.com", "password": "wrong-pass"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()


def test_lockout_after_repeated_failures(client):
    register(client)
    for _ in range(5):
        assert client.post("/api/auth/login", json={"email": "ana@example.com", "password": "bad-password"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "ana@example.com", "password": CRED["password"]}).status_code == 429


def test_me_requires_valid_access_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=bearer("abc.def.ghi")).status_code == 401
    tokens = register(client).json()
    assert client.get("/api/auth/me", headers=bearer(tokens["refresh_token"])).status_code == 401  # wrong type


def test_expired_forged_and_tampered_tokens_rejected(client):
    tokens = register(client).json()
    expired, _, _ = svc.make_token(secret_for(client.app), 1, "access", timedelta(seconds=-5))
    assert client.get("/api/auth/me", headers=bearer(expired)).status_code == 401
    claims = {"iss": svc.ISSUER, "sub": "1", "typ": "access", "jti": "x", "exp": 9999999999}
    assert client.get("/api/auth/me", headers=bearer(jwt.encode(claims, "wrong-key-wrong-key-wrong-key-123", algorithm="HS256"))).status_code == 401
    head, payload, sig = tokens["access_token"].split(".")
    bad = ("A" if sig[0] != "A" else "B") + sig[1:]
    assert client.get("/api/auth/me", headers=bearer(f"{head}.{payload}.{bad}")).status_code == 401
    unsigned = f"{head}.{payload}."
    assert client.get("/api/auth/me", headers=bearer(unsigned)).status_code == 401


def test_refresh_rotates_and_reuse_revokes_everything(client):
    t1 = register(client).json()
    t2 = client.post("/api/auth/refresh", json={"refresh_token": t1["refresh_token"]})
    assert t2.status_code == 200
    assert client.post("/api/auth/refresh", json={"refresh_token": t1["refresh_token"]}).status_code == 401
    assert client.post("/api/auth/refresh", json={"refresh_token": t2.json()["refresh_token"]}).status_code == 401


def test_logout_revokes_refresh(client):
    t = register(client).json()
    assert client.post("/api/auth/logout", json={"refresh_token": t["refresh_token"]}).status_code == 204
    assert client.post("/api/auth/refresh", json={"refresh_token": t["refresh_token"]}).status_code == 401


def test_delete_account(client):
    t = register(client).json()
    assert client.delete("/api/auth/me", headers=bearer(t["access_token"])).status_code == 204
    assert client.get("/api/auth/me", headers=bearer(t["access_token"])).status_code == 401
    assert client.post("/api/auth/login", json={"email": "ana@example.com", "password": CRED["password"]}).status_code == 401


def test_configured_secret_is_used(client, monkeypatch):
    key = "k" * 40
    monkeypatch.setattr(get_settings(), "jwt_secret", key)
    t = register(client).json()
    assert jwt.decode(t["access_token"], key, algorithms=["HS256"], issuer=svc.ISSUER)["typ"] == "access"
