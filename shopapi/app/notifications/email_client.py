"""Client for the external transactional e-mail API."""
import httpx

from app.config import get_settings
from app.utils.logging import get_logger

log = get_logger(__name__)


class EmailClient:
    """Calls POST /messages on the e-mail provider."""

    def __init__(self):
        self.base_url = get_settings().email_api_url

    def _send(self, to: str, subject: str, body: str):
        """POST {email_api_url}/messages"""
        try:
            httpx.post(f"{self.base_url}/messages", json={"to": to, "subject": subject, "text": body}, timeout=5)
        except httpx.HTTPError as exc:
            log.warning("email to %s failed: %s", to, exc)

    def send_welcome(self, to: str):
        """Welcome e-mail after registration."""
        self._send(to, "Welcome to Shop", "Thanks for signing up!")

    def send_receipt(self, to: str, order_id: int, total):
        """Receipt e-mail after a paid order."""
        self._send(to, f"Receipt for order #{order_id}", f"Total charged: ${total}")
