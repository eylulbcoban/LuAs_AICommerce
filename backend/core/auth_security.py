"""
JWT ve şifre hash — AUTH_SECRET_KEY üretimde zorunlu olarak ayarlayın.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import JWTError, jwt


def secret_key() -> str:
    k = os.getenv("AUTH_SECRET_KEY", "").strip()
    return k if k else "luas-dev-auth-secret-change-me"


def access_token_expire_days() -> int:
    try:
        return max(1, min(90, int(os.getenv("AUTH_ACCESS_TOKEN_DAYS", "7"))))
    except ValueError:
        return 7


def hash_password(password: str) -> str:
    """passlib ↔ bcrypt 4.x uyumsuz; doğrudan bcrypt kullanılır (Python 3.13 uyumlu)."""
    digest = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12))
    return digest.decode("ascii")


def verify_password(plain: str, hashed: str) -> bool:
    if not plain or not hashed:
        return False
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("ascii"))
    except (ValueError, TypeError):
        return False


def create_access_token(*, user_id: str, email: str) -> str:
    now = datetime.now(timezone.utc)
    exp = now + timedelta(days=access_token_expire_days())
    payload = {"sub": user_id, "email": email, "exp": exp}
    return jwt.encode(payload, secret_key(), algorithm="HS256")


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, secret_key(), algorithms=["HS256"])


__all__ = [
    "JWTError",
    "create_access_token",
    "decode_access_token",
    "hash_password",
    "verify_password",
]
