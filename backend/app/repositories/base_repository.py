from typing import Any, Generic, List, Optional, Type, TypeVar
from sqlalchemy.orm import Session

ModelType = TypeVar("ModelType")


class BaseRepository(Generic[ModelType]):
    """Generic base repository defining standard data-access primitives."""

    def __init__(self, model: Type[ModelType], db: Session) -> None:
        self.model = model
        self.db = db

    def get_by_id(self, id: str) -> Optional[ModelType]:
        return self.db.query(self.model).filter(getattr(self.model, "id") == id).first()

    def add(self, entity: ModelType, flush: bool = True) -> ModelType:
        self.db.add(entity)
        if flush:
            self.db.flush()
        return entity

    def update(self, entity: ModelType, flush: bool = True) -> ModelType:
        self.db.add(entity)
        if flush:
            self.db.flush()
        return entity

    def delete(self, entity: ModelType, flush: bool = True) -> None:
        self.db.delete(entity)
        if flush:
            self.db.flush()
