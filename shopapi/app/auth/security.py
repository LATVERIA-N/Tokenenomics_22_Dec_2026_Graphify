"""Low-level crypto helpers: password hashing and JWT encode/decode."""
import hashlib
import secrets
from datetime import datetime, timedelta

import bcrypt
import jwt

from app.config import get_settings


class TokenError(Exception):
    """Raised when a JWT is invalid, expired or of the wrong type."""


def hash_password(plain: str) -> str:
    """Hash a password with bcrypt."""
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    """Check a password against its bcrypt hash."""
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_access_token(user_id: int, is_admin: bool) -> str:
    """Sign a short-lived JWT access token."""
    settings = get_settings()
    payload = {
        "sub": str(user_id),
        "adm": is_admin,
        "typ": "access",
        "exp": datetime.utcnow() + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Verify signature + expiry and return the JWT claims."""
    settings = get_settings()
    try:
        claims = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.PyJWTError as exc:
        raise TokenError(str(exc)) from exc
    if claims.get("typ") != "access":
        raise TokenError("wrong token type")
    return claims


def generate_refresh_token() -> tuple:
    """Return (raw_token, sha256_hash, expires_at) for a new refresh token."""
    raw = secrets.token_urlsafe(48)
    expires_at = datetime.utcnow() + timedelta(days=get_settings().refresh_token_days)
    return raw, hash_refresh_token(raw), expires_at


def hash_refresh_token(raw: str) -> str:
    """Refresh tokens are stored hashed, never in plain text."""
    return hashlib.sha256(raw.encode()).hexdigest()
