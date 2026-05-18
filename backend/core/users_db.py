"""
SQLite kullanıcı deposu (demo). Üretimde Postgres vb. kullanın.
"""

from __future__ import annotations

import re
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "users.db"
_lock = threading.Lock()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_users_db() -> None:
    _DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with _lock:
        conn = sqlite3.connect(_DB_PATH)
        try:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                  id TEXT PRIMARY KEY,
                  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                  password_hash TEXT NOT NULL,
                  display_name TEXT NOT NULL,
                  created_at TEXT NOT NULL
                )
                """
            )
            conn.commit()
        finally:
            conn.close()


def normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def normalize_display_name(name: str) -> str:
    t = (name or "").strip()
    t = re.sub(r"\s+", " ", t)
    return t


def create_user(*, email: str, password_hash: str, display_name: str) -> dict[str, Any]:
    uid = uuid.uuid4().hex
    em = normalize_email(email)
    dn = normalize_display_name(display_name)
    created = _now_iso()
    with _lock:
        conn = sqlite3.connect(_DB_PATH)
        try:
            conn.execute(
                "INSERT INTO users (id, email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?, ?)",
                (uid, em, password_hash, dn, created),
            )
            conn.commit()
        finally:
            conn.close()
    return {"id": uid, "email": em, "display_name": dn, "created_at": created}


def get_user_by_email(email: str) -> dict[str, Any] | None:
    em = normalize_email(email)
    with _lock:
        conn = sqlite3.connect(_DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            cur = conn.execute(
                "SELECT id, email, password_hash, display_name, created_at FROM users WHERE email = ?",
                (em,),
            )
            row = cur.fetchone()
            return dict(row) if row else None
        finally:
            conn.close()


def get_user_by_id(user_id: str) -> dict[str, Any] | None:
    with _lock:
        conn = sqlite3.connect(_DB_PATH)
        conn.row_factory = sqlite3.Row
        try:
            cur = conn.execute(
                "SELECT id, email, display_name, created_at FROM users WHERE id = ?",
                (user_id,),
            )
            row = cur.fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

