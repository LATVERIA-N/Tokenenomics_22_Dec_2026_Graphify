"""HTTP endpoints under /products."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth.dependencies import require_admin
from app.db.models import Product
from app.db.session import get_db
from app.repositories.product_repo import ProductRepository

router = APIRouter(prefix="/products", tags=["products"])


class ProductIn(BaseModel):
    sku: str
    name: str
    price: float
    stock: int = 0


@router.get("")
def list_products(q: str = "", db=Depends(get_db)):
    """GET /products?q=term (public)"""
    repo = ProductRepository(db)
    return repo.search(q) if q else repo.list()


@router.get("/{sku}")
def get_product(sku: str, db=Depends(get_db)):
    """GET /products/{sku} (public)"""
    product = ProductRepository(db).get_by_sku(sku)
    if product is None:
        raise HTTPException(status_code=404, detail="not found")
    return product


@router.post("", status_code=201)
def create_product(body: ProductIn, admin=Depends(require_admin), db=Depends(get_db)):
    """POST /products (admin only)"""
    return ProductRepository(db).add(Product(**body.dict()))
