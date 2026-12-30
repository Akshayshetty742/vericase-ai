from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

DEFAULT_USERS_PATH = Path(__file__).resolve().parent.parent / "data" / "users.json"
DEFAULT_SECRET = "vericase-dev-secret-change-in-production"
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7  # 7 days
PBKDF2_ITERATIONS = 200_000

DEMO_EMAIL = "reviewer@vericase.ai"
DEMO_PASSWORD = "demo-password-123"
DEMO_NAME = "Dr. Demo Reviewer"
DEMO_ROLE = "PV Reviewer"


def _secret_key() -> bytes:
    return os.getenv("SECRET_KEY", DEFAULT_SECRET).encode("utf-8")


def hash_password(password: str, salt_hex: Optional[str] = None) -> str:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        PBKDF2_ITERATIONS,
    )
    return f"{salt.hex()}:{digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, expected_hex = stored_hash.split(":", 1)
    except ValueError:
        return False
    candidate = hash_password(password, salt_hex=salt_hex)
    _, candidate_hex = candidate.split(":", 1)
    return hmac.compare_digest(candidate_hex, expected_hex)


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(user: dict[str, Any]) -> str:
    now = int(time.time())
    payload = {
        "sub": user["user_id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
        "iat": now,
        "exp": now + TOKEN_TTL_SECONDS,
    }
    payload_b64 = _b64url_encode(
        json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    )
    sig = hmac.new(_secret_key(), payload_b64.encode("ascii"), hashlib.sha256).digest()
    return f"{payload_b64}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> Optional[dict[str, Any]]:
    try:
        payload_b64, sig_b64 = token.split(".", 1)
        expected_sig = hmac.new(
            _secret_key(), payload_b64.encode("ascii"), hashlib.sha256
        ).digest()
        if not hmac.compare_digest(_b64url_encode(expected_sig), sig_b64):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def public_user(record: dict[str, Any]) -> dict[str, Any]:
    return {
        "user_id": record["user_id"],
        "name": record["name"],
        "email": record["email"],
        "role": record["role"],
        "created_at": record["created_at"],
    }


class UserStore:
    """Thread-safe local JSON user store pre-seeded with the demo reviewer account."""

    def __init__(self, users_path: Optional[Path] = None) -> None:
        self.users_path = Path(users_path) if users_path is not None else DEFAULT_USERS_PATH
        self._lock = threading.Lock()
        self._users: list[dict[str, Any]] = []
        self._load_or_seed()

    def _load_or_seed(self) -> None:
        if self.users_path.exists():
            try:
                raw = json.loads(self.users_path.read_text(encoding="utf-8"))
                if isinstance(raw, list):
                    self._users = raw
            except json.JSONDecodeError:
                self._users = []

        if not any(u.get("email", "").lower() == DEMO_EMAIL for u in self._users):
            demo_user = {
                "user_id": "USR-DEMO-001",
                "name": DEMO_NAME,
                "email": DEMO_EMAIL,
                "role": DEMO_ROLE,
                "password_hash": hash_password(DEMO_PASSWORD),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            self._users.insert(0, demo_user)
            self._save()

    def _save(self) -> None:
        self.users_path.parent.mkdir(parents=True, exist_ok=True)
        self.users_path.write_text(
            json.dumps(self._users, indent=2) + "\n",
            encoding="utf-8",
        )

    def get_by_email(self, email: str) -> Optional[dict[str, Any]]:
        norm = email.strip().lower()
        with self._lock:
            return next((u for u in self._users if u["email"].lower() == norm), None)

    def get_by_id(self, user_id: str) -> Optional[dict[str, Any]]:
        with self._lock:
            return next((u for u in self._users if u["user_id"] == user_id), None)

    def create_user(self, *, name: str, email: str, password: str, role: str) -> dict[str, Any]:
        norm_email = email.strip().lower()
        with self._lock:
            if any(u["email"].lower() == norm_email for u in self._users):
                raise ValueError("An account with this email already exists.")
            record = {
                "user_id": f"USR-{uuid.uuid4().hex[:8].upper()}",
                "name": name.strip(),
                "email": norm_email,
                "role": role.strip() or "PV Reviewer",
                "password_hash": hash_password(password),
                "created_at": datetime.now(timezone.utc).isoformat(),
            }
            self._users.append(record)
            self._save()
            return public_user(record)

    def authenticate(self, email: str, password: str) -> Optional[dict[str, Any]]:
        record = self.get_by_email(email)
        if not record:
            return None
        if not verify_password(password, record.get("password_hash", "")):
            return None
        return public_user(record)
