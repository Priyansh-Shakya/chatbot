from datetime import datetime, timedelta, timezone
from typing import Any, List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, model_validator

from app.features.assets.schemas import AssetRef
from app.features.characters.schemas import ContentRating, Visibility


class ChatBase(BaseModel):
    character_id: UUID
    persona_id: Optional[UUID] = None
    pinned: Optional[bool] = False
    archived: Optional[bool] = False
    message_count: Optional[int] = 0


class ChatWrite(ChatBase):
    pass


class ChatCreate(ChatBase):
    pass


class ChatRow(BaseModel):
    id: UUID
    user_id: UUID
    character_id: UUID
    persona_id: Optional[UUID] = None
    pinned: bool = False
    archived: bool = False
    last_message_at: Optional[datetime] = None
    last_message_preview: Optional[str] = None
    message_count: int = 0
    response_length: Optional[Literal["short", "long", "adaptive"]] = "adaptive"
    created_at: datetime


class ChatCharacter(BaseModel):
    id: UUID
    name: str
    image: Optional[AssetRef] = None
    content_rating: ContentRating
    visibility: Visibility
    chat_count: int


class ChatPersona(BaseModel):
    id: UUID
    name: str
    avatar: Optional[AssetRef] = None


def _asset_ref(asset_id: UUID | None, mime_type: str | None, status: str | None) -> dict | None:
    if asset_id is None:
        return None
    return {
        "id": asset_id,
        "url": f"http://localhost:8000/api/v1/assets/file/{asset_id}",
        "expires_at": datetime.now(timezone.utc) + timedelta(days=365),
        "mime_type": mime_type or "application/octet-stream",
        "moderation_status": status or "approved",
    }


class ChatRead(ChatRow):
    character: ChatCharacter
    persona: Optional[ChatPersona] = None
    mode: ContentRating

    @model_validator(mode="before")
    @classmethod
    def build_related_details(cls, value: Any) -> Any:
        if not isinstance(value, dict) or "character" in value:
            return value

        row = dict(value)
        character_rating = row.pop("character_content_rating", ContentRating.general)
        character_id = row["character_id"]
        row["character"] = {
            "id": character_id,
            "name": row.pop("character_name"),
            "image": _asset_ref(
                row.pop("character_image_asset_id", None),
                row.pop("character_image_mime_type", None),
                row.pop("character_image_status", None),
            ),
            "content_rating": character_rating,
            "visibility": row.pop("character_visibility", Visibility.public),
            "chat_count": row.pop("character_chat_count", 0) or 0,
        }
        row["mode"] = character_rating

        persona_name = row.pop("persona_name", None)
        persona_id = row.get("persona_id")
        persona_avatar_id = row.pop("persona_avatar_asset_id", None)
        persona_avatar_mime_type = row.pop("persona_avatar_mime_type", None)
        persona_avatar_status = row.pop("persona_avatar_status", None)
        row["persona"] = (
            {
                "id": persona_id,
                "name": persona_name,
                "avatar": _asset_ref(
                    persona_avatar_id,
                    persona_avatar_mime_type,
                    persona_avatar_status,
                ),
            }
            if persona_id is not None and persona_name is not None
            else None
        )
        return row


class ChatUpdate(BaseModel):
    pinned: Optional[bool] = None
    archived: Optional[bool] = None
    response_length: Optional[Literal["short", "long", "adaptive"]] = None
    last_message_at: Optional[datetime] = None
    last_message_preview: Optional[str] = None


class ChatList(BaseModel):
    items: List[ChatRead]
