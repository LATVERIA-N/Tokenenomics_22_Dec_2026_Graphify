"""Queries on the products table."""
from app.db.models import Product
from app.repositories.base import BaseRepository


class ProductRepository(BaseRepository):
    """Data access for Product rows."""

    model = Product

    def get_by_sku(self, sku: str):
        """SELECT * FROM products WHERE sku = :sku"""
        return self.session.query(Product).filter(Product.sku == sku).first()

    def search(self, term: str, limit: int = 20):
        """SELECT * FROM products WHERE name ILIKE :term"""
        return self.session.query(Product).filter(Product.name.ilike(f"%{term}%")).limit(limit).all()

    def reserve_stock(self, product: Product, quantity: int) -> bool:
        """UPDATE products SET stock = stock - :quantity (if enough stock)."""
        if product.stock < quantity:
            return False
        product.stock -= quantity
        self.session.flush()
        return True

    def release_stock(self, product: Product, quantity: int):
        """UPDATE products SET stock = stock + :quantity"""
        product.stock += quantity
        self.session.flush()
