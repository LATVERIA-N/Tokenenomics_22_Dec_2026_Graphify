"""Client for the external payment provider REST API."""
import httpx

from app.config import get_settings
from app.utils.logging import get_logger

log = get_logger(__name__)


class PaymentError(Exception):
    """Raised when the payment provider declines or fails."""


class PaymentGateway:
    """Calls POST /charges and POST /refunds on the payment provider."""

    def __init__(self):
        settings = get_settings()
        self.base_url = settings.payment_api_url
        self.headers = {"Authorization": f"Bearer {settings.payment_api_key}"}

    def charge(self, amount_cents: int, currency: str, reference: str) -> str:
        """POST {payment_api_url}/charges -> returns the provider charge id."""
        resp = httpx.post(
            f"{self.base_url}/charges",
            json={"amount": amount_cents, "currency": currency, "reference": reference},
            headers=self.headers,
            timeout=10,
        )
        if resp.status_code != 201:
            log.warning("charge failed for %s: %s", reference, resp.text)
            raise PaymentError(resp.text)
        return resp.json()["id"]

    def refund(self, charge_id: str) -> None:
        """POST {payment_api_url}/refunds"""
        resp = httpx.post(f"{self.base_url}/refunds", json={"charge": charge_id}, headers=self.headers, timeout=10)
        if resp.status_code != 201:
            raise PaymentError(resp.text)
