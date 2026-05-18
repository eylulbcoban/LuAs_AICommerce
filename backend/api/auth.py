"""
Kimlik doğrulama API — kayıt, giriş, oturum bilgisi.
"""

from __future__ import annotations

import sqlite3

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from pydantic import BaseModel, EmailStr, Field

from ..core.auth_security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from ..core.users_db import create_user, get_user_by_email, get_user_by_id

router = APIRouter()
security = HTTPBearer(auto_error=False)


class UserPublic(BaseModel):
    id: str
    email: str
    display_name: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic


class RegisterBody(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    display_name: str = Field(..., min_length=2, max_length=80)


class LoginBody(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


def _public(u: dict) -> UserPublic:
    return UserPublic(id=u["id"], email=u["email"], display_name=u["display_name"])


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> dict | None:
    if credentials is None:
        return None
    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except JWTError:
        return None
    uid = payload.get("sub")
    if not uid:
        return None
    return get_user_by_id(str(uid))


async def require_user(user: dict | None = Depends(get_optional_user)) -> dict:
    if user is None:
        raise HTTPException(status_code=401, detail="Oturum açmanız gerekiyor.")
    return user


@router.post(
    "/register",
    response_model=TokenResponse,
    summary="Yeni hesap oluştur",
)
async def register(body: RegisterBody):
    pw_hash = hash_password(body.password)
    try:
        row = create_user(email=str(body.email), password_hash=pw_hash, display_name=body.display_name)
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="Bu e-posta adresi zaten kayıtlı.")
    token = create_access_token(user_id=row["id"], email=row["email"])
    return TokenResponse(access_token=token, user=_public(row))


@router.post("/login", response_model=TokenResponse, summary="Giriş yap")
async def login(body: LoginBody):
    u = get_user_by_email(str(body.email))
    if not u or not verify_password(body.password, u["password_hash"]):
        raise HTTPException(status_code=401, detail="E-posta veya şifre hatalı.")
    token = create_access_token(user_id=u["id"], email=u["email"])
    pub = {k: v for k, v in u.items() if k != "password_hash"}
    return TokenResponse(access_token=token, user=_public(pub))


@router.get("/me", response_model=UserPublic, summary="Oturumdaki kullanıcı")
async def me(user: dict = Depends(require_user)):
    return _public(user)


@router.post("/logout", summary="Çıkış (istemci token siler)")
async def logout():
    """JWT stateless — gerçek çıkış için istemci token'ı silmelidir."""
    return {"ok": True}
