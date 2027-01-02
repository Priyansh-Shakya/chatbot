from pydantic import BaseModel, Field, field_validator
from uuid import UUID
from datetime import datetime
from typing import Optional, Any, List
from enum import Enum


class ContentRating(str, Enum):
    general = "general"
    mature = "mature"


class Visibility(str, Enum):
    private = "private"
    unlisted = "unlisted"
    public = "public"


class CharacterStatus(str, Enum):
    draft = "draft"
    pending_review = "pending_review"
    active = "active"
    removed = "removed"


class AssetRef(BaseModel):
    id: UUID
    url: str
    expires_at: datetime
    width: Optional[int] = None
    height: Optional[int] = None
    mime_type: str
    moderation_status: str


class UserSummary(BaseModel):
    id: UUID
    name: str
    avatar: Optional[AssetRef] = None


class Tag(BaseModel):
    slug: str
    label: str
    kind: str
    is_adult: bool


class CharacterBrief(BaseModel):
    id: UUID
    name: str
    image: Optional[AssetRef] = None


class CharacterSummary(CharacterBrief):
    tagline: str = Field(..., max_length=200)
    content_rating: ContentRating
    visibility: Visibility
    status: CharacterStatus
    tags: List[Tag]
    creator: UserSummary
    chat_count: int
    favorite_count: int
    is_favorite: bool
    created_at: datetime


class CharacterMember(BaseModel):
    id: UUID
    name: str
    avatar: Optional[AssetRef] = None
    age: int = Field(..., ge=0)
    appearance: str
    personality: Optional[str] = None
    sort_order: int
    present_at_start: bool


class CharacterMemberInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=60)
    personality: Optional[str] = Field(None, max_length=4000)
    appearance: Optional[str] = Field(None, max_length=4000)
    age: int = Field(..., ge=0)
    avatar_asset_id: Optional[UUID] = None
    sort_order: Optional[int] = 0
    present_at_start: Optional[bool] = True


class CharacterMemberUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=60)
    personality: Optional[str] = Field(None, max_length=4000)
    appearance: Optional[str] = Field(None, max_length=4000)
    age: Optional[int] = Field(None, ge=0)
    avatar_asset_id: Optional[UUID] = None
    sort_order: Optional[int] = None
    present_at_start: Optional[bool] = None


class CharacterDetail(CharacterSummary):
    scenario: str
    greeting: str
    example_dialogue: Optional[str] = None
    members: List[CharacterMember] = Field(..., min_length=1)
    is_owner: bool
    updated_at: datetime


def _validate_greeting(value: object) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Opening message cannot be empty")
    return value.strip()


class CharacterCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    tagline: str = Field(..., max_length=200)
    scenario: str = Field(..., max_length=8000)
    greeting: str = Field(..., min_length=1, max_length=4000)
    example_dialogue: Optional[str] = Field(None, max_length=8000)
    image_asset_id: Optional[UUID] = None
    content_rating: ContentRating
    visibility: Visibility
    tag_slugs: Optional[List[str]] = Field(None, max_length=12)
    members: List[CharacterMemberInput] = Field(..., min_length=1, max_length=12)

    @field_validator("greeting", mode="before")
    @classmethod
    def greeting_must_have_content(cls, value: object) -> str:
        return _validate_greeting(value)


class CharacterUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=80)
    tagline: Optional[str] = Field(None, max_length=200)
    scenario: Optional[str] = Field(None, max_length=8000)
    greeting: Optional[str] = Field(None, min_length=1, max_length=4000)
    example_dialogue: Optional[str] = Field(None, max_length=8000)
    image_asset_id: Optional[UUID] = None
    content_rating: Optional[ContentRating] = None
    visibility: Optional[Visibility] = None
    tag_slugs: Optional[List[str]] = Field(None, max_length=12)

    @field_validator("greeting", mode="before")
    @classmethod
    def greeting_must_have_content(cls, value: object) -> str:
        return _validate_greeting(value)


class CharacterPage(BaseModel):
    items: List[CharacterSummary]
    next_cursor: Optional[str] = None
