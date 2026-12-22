"""Checkout use-case: reserve stock, create order, charge payment."""
from decimal import Decimal

from app.notifications.email_client import EmailClient
from app.repositories.order_repo import OrderRepository
from app.repositories.product_repo import ProductRepository
from app.services.payment_gateway import PaymentError, PaymentGateway
from app.utils.logging import get_logger

log = get_logger(__name__)


class OutOfStockError(Exception):
    """Raised when a requested quantity is not available."""


class OrderService:
    """Places and lists orders; coordinates DB writes and the payment API."""

    def __init__(self, session):
        self.orders = OrderRepository(session)
        self.products = ProductRepository(session)
        self.payments = PaymentGateway()
        self.email = EmailClient()

    def place_order(self, user, items: list) -> object:
        """items = [{"sku": str, "quantity": int}, ...]"""
        order = self.orders.create_order(user.id)
        total = Decimal("0")
        reserved = []
        for line in items:
            product = self.products.get_by_sku(line["sku"])
            if product is None or not self.products.reserve_stock(product, line["quantity"]):
                self._rollback_stock(reserved)
                raise OutOfStockError(line["sku"])
            reserved.append((product, line["quantity"]))
            self.orders.add_item(order, product.id, line["quantity"], product.price)
            total += product.price * line["quantity"]
        order.total = total
        try:
            charge_id = self.payments.charge(int(total * 100), "USD", f"order-{order.id}")
        except PaymentError:
            self._rollback_stock(reserved)
            self.orders.mark_failed(order)
            raise
        self.orders.mark_paid(order, charge_id)
        self.email.send_receipt(user.email, order.id, total)
        log.info("order %s paid", order.id)
        return order

    def list_orders(self, user):
        """Orders belonging to the user."""
        return self.orders.list_for_user(user.id)

    def _rollback_stock(self, reserved):
        """Give back stock reserved earlier in a failed checkout."""
        for product, qty in reserved:
            self.products.release_stock(product, qty)
