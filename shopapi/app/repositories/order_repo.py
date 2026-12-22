"""Queries on the orders and order_items tables."""
from app.db.models import Order, OrderItem
from app.repositories.base import BaseRepository


class OrderRepository(BaseRepository):
    """Data access for Order and OrderItem rows."""

    model = Order

    def create_order(self, user_id: int):
        """INSERT INTO orders"""
        return self.add(Order(user_id=user_id, status="pending"))

    def add_item(self, order: Order, product_id: int, quantity: int, unit_price):
        """INSERT INTO order_items"""
        return self.add(OrderItem(order_id=order.id, product_id=product_id, quantity=quantity, unit_price=unit_price))

    def list_for_user(self, user_id: int):
        """SELECT * FROM orders WHERE user_id = :user_id"""
        return self.session.query(Order).filter(Order.user_id == user_id).all()

    def mark_paid(self, order: Order, payment_ref: str):
        """UPDATE orders SET status = 'paid', payment_ref = :ref"""
        order.status = "paid"
        order.payment_ref = payment_ref
        self.session.flush()

    def mark_failed(self, order: Order):
        """UPDATE orders SET status = 'failed'"""
        order.status = "failed"
        self.session.flush()
