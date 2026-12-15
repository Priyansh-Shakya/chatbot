from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime
from typing import Optional, Any, List


class PersonaBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)
    behavior: Optional[str] = Field(None, max_length=4000)
    appearance: Optional[str] = Field(None, max_length=4000)
    age: int = Field(..., ge=18)
    avatar_asset_id: Optional[UUID] = None
    is_default: Optional[bool] = False


class PersonaInput(PersonaBase):
    pass


class PersonaUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=60)
    behavior: Optional[str] = Field(None, max_length=4000)
    appearance: Optional[str] = Field(None, max_length=4000)
    age: Optional[int] = Field(None, ge=18)
    avatar_asset_id: Optional[UUID] = None
    is_default: Optional[bool] = None


class PersonaRead(BaseModel):
    id: UUID
    user_id: Optional[UUID] = None
    name: str
    behavior: Optional[str] = None
    appearance: Optional[str] = None
    age: int
    is_default: bool
    avatar_asset_id: Optional[UUID] = None
    avatar: Optional[Any] = None
    created_at: datetime
    updated_at: datetime


class PersonaListResponse(BaseModel):
    items: List[PersonaRead]
