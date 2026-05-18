"""Şifre hash / doğrulama — Python 3.13 + bcrypt doğrudan kullanım."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path


class TestAuthSecurity(unittest.TestCase):
    def test_hash_verify_roundtrip(self) -> None:
        from backend.core.auth_security import hash_password, verify_password

        h = hash_password("correcthorse123")
        self.assertTrue(h.startswith("$2"))
        self.assertTrue(verify_password("correcthorse123", h))
        self.assertFalse(verify_password("wrong", h))

    def test_register_flow_sqlite(self) -> None:
        import backend.core.users_db as ud

        ud._DB_PATH = Path(tempfile.mkdtemp()) / "users.db"
        from backend.core.users_db import create_user, get_user_by_email, init_users_db
        from backend.core.auth_security import hash_password, verify_password

        init_users_db()
        pw = "secret12345"
        h = hash_password(pw)
        create_user(email="x@y.com", password_hash=h, display_name="XY")
        row = get_user_by_email("x@y.com")
        assert row is not None
        self.assertTrue(verify_password(pw, row["password_hash"]))


if __name__ == "__main__":
    unittest.main()
