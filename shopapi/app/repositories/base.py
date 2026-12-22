"""Generic repository with the common CRUD queries."""
from sqlalchemy.orm import Session


class BaseRepository:
    """Wraps a SQLAlchemy Session for a single model class."""

    model = None

    def __init__(self, session: Session):
        self.session = session

    def get(self, obj_id: int):
        """SELECT * FROM <table> WHERE id = :id"""
        return self.session.get(self.model, obj_id)

    def list(self, limit: int = 50, offset: int = 0):
        """SELECT * FROM <table> LIMIT :limit OFFSET :offset"""
        return self.session.query(self.model).offset(offset).limit(limit).all()

    def add(self, obj):
        """INSERT a new row and flush to obtain its id."""
        self.session.add(obj)
        self.session.flush()
        return obj

    def delete(self, obj):
        """DELETE a row."""
        self.session.delete(obj)
