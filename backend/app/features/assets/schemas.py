from pydantic import BaseModel, Field
from uuid import UUID
from datetime import datetime
from typing import Optional, Dict, Any
from enum import Enum


class AssetKind(str, Enum):
    avatar = "avatar"
    cover = "cover"
    persona = "persona"
    character_image = "character_image"
    reference_sheet = "reference_sheet"


class AssetCreate(BaseModel):
    kind: AssetKind
    mime_type: str
    size_bytes: int = Field(..., ge=1, le=10485760)


class AssetRef(BaseModel):
    id: UUID
    url: str
    expires_at: datetime
    width: Optional[int] = None
    height: Optional[int] = None
    mime_type: str
    moderation_status: str = "approved"


class UploadTarget(BaseModel):
    url: str
    method: str = "PUT"
    headers: Dict[str, str] = Field(default_factory=dict)
    expires_at: datetime


class AssetReservationResponse(BaseModel):
    asset_id: UUID
    upload: UploadTarget
