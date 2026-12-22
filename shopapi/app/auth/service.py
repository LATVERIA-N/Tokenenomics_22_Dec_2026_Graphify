"""Authentication use-cases: register, login, refresh, logout."""
from app.auth.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.notifications.email_client import EmailClient
from app.repositories.user_repo import RefreshTokenRepository, UserRepository
from app.utils.logging import get_logger

log = get_logger(__name__)


class AuthError(Exception):
    """Raised for bad credentials or unusable tokens."""


class AuthService:
    """Orchestrates the whole authentication flow."""

    def __init__(self, session):
        self.users = UserRepository(session)
        self.tokens = RefreshTokenRepository(session)
        self.email = EmailClient()

    def register(self, email: str, password: str):
        """Create an account and send a welcome email."""
        if self.users.get_by_email(email):
            raise AuthError("email already registered")
        user = self.users.create_user(email, hash_password(password))
        self.email.send_welcome(user.email)
        log.info("registered user %s", user.id)
        return user

    def login(self, email: str, password: str) -> dict:
        """Verify credentials and issue an access + refresh token pair."""
        user = self.users.get_by_email(email)
        if not user or not user.is_active or not verify_password(password, user.password_hash):
            raise AuthError("invalid credentials")
        return self._issue_tokens(user)

    def refresh(self, raw_refresh_token: str) -> dict:
        """Rotate a refresh token: revoke the old one, issue a new pair."""
        stored = self.tokens.find_valid(hash_refresh_token(raw_refresh_token))
        if stored is None:
            raise AuthError("refresh token invalid or expired")
        self.tokens.revoke(stored)
        user = self.users.get(stored.user_id)
        return self._issue_tokens(user)

    def logout(self, user_id: int):
        """Revoke every refresh token of the user."""
        self.tokens.revoke_all_for_user(user_id)

    def _issue_tokens(self, user) -> dict:
        """Mint a JWT access token and persist a hashed refresh token."""
        raw, token_hash, expires_at = generate_refresh_token()
        self.tokens.store(user.id, token_hash, expires_at)
        return {
            "access_token": create_access_token(user.id, user.is_admin),
            "refresh_token": raw,
            "token_type": "bearer",
        }
