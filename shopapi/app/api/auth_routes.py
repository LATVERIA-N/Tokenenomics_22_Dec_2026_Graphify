"""HTTP endpoints under /auth."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.auth.dependencies import get_current_user
from app.auth.service import AuthError, AuthService
from app.db.session import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


class Credentials(BaseModel):
    email: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


@router.post("/register", status_code=201)
def register(body: Credentials, db=Depends(get_db)):
    """POST /auth/register -> create account, send welcome e-mail"""
    try:
        user = AuthService(db).register(body.email, body.password)
    except AuthError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"id": user.id, "email": user.email}


@router.post("/login")
def login(body: Credentials, db=Depends(get_db)):
    """POST /auth/login -> access + refresh tokens"""
    try:
        return AuthService(db).login(body.email, body.password)
    except AuthError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.post("/refresh")
def refresh(body: RefreshRequest, db=Depends(get_db)):
    """POST /auth/refresh -> rotated token pair"""
    try:
        return AuthService(db).refresh(body.refresh_token)
    except AuthError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@router.post("/logout", status_code=204)
def logout(user=Depends(get_current_user), db=Depends(get_db)):
    """POST /auth/logout (requires Bearer token)"""
    AuthService(db).logout(user.id)


@router.get("/me")
def me(user=Depends(get_current_user)):
    """GET /auth/me (requires Bearer token)"""
    return {"id": user.id, "email": user.email, "is_admin": user.is_admin}
