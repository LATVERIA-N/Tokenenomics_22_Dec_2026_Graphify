"""Application settings loaded from environment variables."""
import os
from dataclasses import dataclass, field


@dataclass
class Settings:
    """Central configuration object shared by every layer of the app."""

    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", "sqlite:///shop.db"))
    jwt_secret: str = field(default_factory=lambda: os.getenv("JWT_SECRET", "change-me"))
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 7
    payment_api_url: str = field(default_factory=lambda: os.getenv("PAYMENT_API_URL", "https://api.paystub.example/v1"))
    payment_api_key: str = field(default_factory=lambda: os.getenv("PAYMENT_API_KEY", ""))
    email_api_url: str = field(default_factory=lambda: os.getenv("EMAIL_API_URL", "https://mail.example/v2"))


_settings = None


def get_settings() -> Settings:
    """Return a cached Settings instance (singleton)."""
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings
