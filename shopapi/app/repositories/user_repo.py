"""Queries on the users and refresh_tokens tables."""
from datetime import datetime

from app.db.models import RefreshToken, User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository):
    """Data access for User rows."""

    model = User

    def get_by_email(self, email: str):
        """SELECT * FROM users WHERE email = :email"""
        return self.session.query(User).filter(User.email == email).first()

    def create_user(self, email: str, password_hash: str, is_admin: bool = False):
        """INSERT INTO users"""
        return self.add(User(email=email, password_hash=password_hash, is_admin=is_admin))

    def deactivate(self, user: User):
        """UPDATE users SET is_active = false"""
        user.is_active = False
        self.session.flush()


class RefreshTokenRepository(BaseRepository):
    """Data access for RefreshToken rows."""

    model = RefreshToken

    def store(self, user_id: int, token_hash: str, expires_at: datetime):
        """INSERT INTO refresh_tokens"""
        return self.add(RefreshToken(user_id=user_id, token_hash=token_hash, expires_at=expires_at))

    def find_valid(self, token_hash: str):
        """SELECT a non-revoked, non-expired refresh token."""
        return (
            self.session.query(RefreshToken)
            .filter(RefreshToken.token_hash == token_hash)
            .filter(RefreshToken.revoked.is_(False))
            .filter(RefreshToken.expires_at > datetime.utcnow())
            .first()
        )

    def revoke(self, token: RefreshToken):
        """UPDATE refresh_tokens SET revoked = true"""
        token.revoked = True
        self.session.flush()

    def revoke_all_for_user(self, user_id: int):
        """UPDATE refresh_tokens SET revoked = true WHERE user_id = :user_id"""
        self.session.query(RefreshToken).filter(RefreshToken.user_id == user_id).update({"revoked": True})
