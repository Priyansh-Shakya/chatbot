from typing import TypeVar, Type, Any
import asyncpg
from fastapi import HTTPException
from pydantic import BaseModel, TypeAdapter

T = TypeVar("T", bound=BaseModel)


class SqlHelper:
    def __init__(self, db: asyncpg.Connection):
        self.db = db

    async def fetch_one(self, query: str, *args: Any, model: Type[T], raise_404: bool = True) -> T | None:
        row = await self.db.fetchrow(query, *args)
        if not row:
            if raise_404:
                raise HTTPException(status_code=404, detail="Record not found")
            return None
        return model.model_validate(dict(row))

    async def fetch_all(self, query: str, *args: Any, model: Type[T]) -> list[T]:
        rows = await self.db.fetch(query, *args)
        adapter = TypeAdapter(list[model])
        return adapter.validate_python([dict(r) for r in rows])

    async def insert(self, table: str, data: dict[str, Any], model: Type[T]) -> T:
        cols = list(data.keys())
        placeholders = ", ".join(f"${i}" for i in range(1, len(cols) + 1))
        col_names = ", ".join(cols)
        query = f"INSERT INTO {table} ({col_names}) VALUES ({placeholders}) RETURNING *"
        row = await self.db.fetchrow(query, *data.values())
        return model.model_validate(dict(row))

    async def update(
        self,
        table: str,
        data: BaseModel | dict[str, Any],
        where: dict[str, Any],
        model: Type[T],
    ) -> T:
        # Automatically drops unset fields from PATCH models (e.g., ProfileUpdate)
        values = data.model_dump(exclude_unset=True) if isinstance(data, BaseModel) else data
        if not values:
            raise HTTPException(status_code=400, detail="No fields provided to update")

        set_clauses = [f"{col} = ${i}" for i, col in enumerate(values.keys(), start=1)]
        where_clauses = [
            f"{col} = ${i}" for i, col in enumerate(where.keys(), start=len(values) + 1)
        ]

        query = (
            f"UPDATE {table} SET {', '.join(set_clauses)} "
            f"WHERE {' AND '.join(where_clauses)} RETURNING *"
        )
        row = await self.db.fetchrow(query, *values.values(), *where.values())
        if not row:
            raise HTTPException(status_code=404, detail="Record not found")
        return model.model_validate(dict(row))

    async def delete(self, table: str, where: dict[str, Any]) -> bool:
        where_clauses = [f"{col} = ${i}" for i, col in enumerate(where.keys(), start=1)]
        query = f"DELETE FROM {table} WHERE {' AND '.join(where_clauses)} RETURNING 1"
        row = await self.db.fetchrow(query, *where.values())
        if not row:
            raise HTTPException(status_code=404, detail="Record not found")
        return True



