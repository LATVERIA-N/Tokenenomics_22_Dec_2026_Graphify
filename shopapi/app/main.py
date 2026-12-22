"""Application entry point: builds the FastAPI app and mounts routers."""
from fastapi import FastAPI

from app.api import auth_routes, order_routes, product_routes
from app.db.session import init_db
from app.utils.logging import get_logger

log = get_logger(__name__)


def create_app() -> FastAPI:
    """App factory used by uvicorn: `uvicorn app.main:create_app --factory`."""
    app = FastAPI(title="Shop API", version="1.0.0")
    app.include_router(auth_routes.router)
    app.include_router(product_routes.router)
    app.include_router(order_routes.router)

    @app.on_event("startup")
    def on_startup():
        init_db()
        log.info("database ready")

    @app.get("/health")
    def health():
        """GET /health"""
        return {"status": "ok"}

    return app
