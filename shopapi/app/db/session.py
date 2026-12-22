"""Database engine and session management (SQLAlchemy)."""
from contextlib import contextmanager

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config import get_settings

Base = declarative_base()

_engine = None
_SessionLocal = None


def get_engine():
    """Create the SQLAlchemy engine once and reuse it."""
    global _engine
    if _engine is None:
        _engine = create_engine(get_settings().database_url, pool_pre_ping=True)
    return _engine


def get_session_factory():
    """Return the sessionmaker bound to the engine."""
    global _SessionLocal
    if _SessionLocal is None:
        _SessionLocal = sessionmaker(bind=get_engine(), autoflush=False)
    return _SessionLocal


@contextmanager
def db_session():
    """Unit-of-work context: commit on success, rollback on error."""
    session = get_session_factory()()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def get_db():
    """FastAPI dependency that yields a database session per request."""
    with db_session() as session:
        yield session


def init_db():
    """Create all tables declared on Base."""
    from app.db import models  # noqa: F401  (register models)

    Base.metadata.create_all(bind=get_engine())
