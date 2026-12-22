"""HTTP endpoints under /orders (all require a logged-in user)."""
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth.dependencies import get_current_user
from app.db.session import get_db
from app.services.order_service import OrderService, OutOfStockError
from app.services.payment_gateway import PaymentError

router = APIRouter(prefix="/orders", tags=["orders"])


class OrderLine(BaseModel):
    sku: str
    quantity: int


class OrderIn(BaseModel):
    items: List[OrderLine]


@router.post("", status_code=201)
def place_order(body: OrderIn, user=Depends(get_current_user), db=Depends(get_db)):
    """POST /orders (requires Bearer token) -> reserve stock, charge card, return order"""
    try:
        order = OrderService(db).place_order(user, [i.dict() for i in body.items])
    except OutOfStockError as exc:
        raise HTTPException(status_code=409, detail=f"out of stock: {exc}")
    except PaymentError:
        raise HTTPException(status_code=402, detail="payment declined")
    return {"id": order.id, "status": order.status, "total": str(order.total)}


@router.get("")
def my_orders(user=Depends(get_current_user), db=Depends(get_db)):
    """GET /orders (requires Bearer token) -> current user's orders"""
    return OrderService(db).list_orders(user)
