from datetime import datetime
from enum import Enum
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class TurnInitiator(str, Enum):
    user = "user"
    ai = "ai"
    system = "system"


class MessageAuthor(str, Enum):
    user = "user"
    ai = "ai"


class SpeakerType(str, Enum):
    persona = "persona"
    member = "member"
    narrator = "narrator"
    npc = "npc"


class MessageVisibility(str, Enum):
    public = "public"
    whisper = "whisper"
    hidden = "hidden"


class TurnCreate(BaseModel):
    chat_id: UUID
    position: int
    initiated_by: TurnInitiator
    selected_variant_id: Optional[UUID] = None


class TurnRow(BaseModel):
    id: UUID
    chat_id: UUID
    position: int
    initiated_by: TurnInitiator
    selected_variant_id: Optional[UUID] = None
    created_at: datetime


class TurnVariantCreate(BaseModel):
    turn_id: UUID
    idx: int
    model: Optional[str] = None


class TurnVariantRow(BaseModel):
    id: UUID
    turn_id: UUID
    idx: int
    model: Optional[str] = None
    created_at: datetime


class MessageCreate(BaseModel):
    variant_id: UUID
    position: int
    author: MessageAuthor
    speaker: SpeakerType
    member_id: Optional[UUID] = None
    speaker_name: Optional[str] = None
    text: str
    visibility: MessageVisibility = MessageVisibility.public
    audience: Optional[List[str]] = None
    edited: bool = False


class MessageRow(BaseModel):
    id: UUID
    variant_id: UUID
    position: int
    author: MessageAuthor
    speaker: SpeakerType
    member_id: Optional[UUID] = None
    speaker_name: Optional[str] = None
    text: str
    visibility: MessageVisibility
    audience: Optional[List[str]] = None
    edited: bool
    created_at: datetime


class SpeakerRead(BaseModel):
    type: SpeakerType
    member_id: Optional[UUID] = None
    name: Optional[str] = None


class MessageRead(BaseModel):
    id: UUID
    speaker: SpeakerRead
    author: MessageAuthor
    text: str
    visibility: MessageVisibility
    audience: Optional[List[str]] = None
    edited: bool = False
    position: int
    created_at: datetime


class TurnVariantRead(BaseModel):
    id: UUID
    index: int
    is_selected: bool
    messages: List[MessageRead]
    model: Optional[str] = None
    created_at: datetime


class TurnRead(BaseModel):
    id: UUID
    chat_id: UUID
    position: int
    initiated_by: TurnInitiator
    variant_count: int
    selected_variant: Optional[TurnVariantRead] = None
    created_at: datetime


class TurnPage(BaseModel):
    items: List[TurnRead]
    next_cursor: Optional[str] = None


class SendLine(BaseModel):
    speaker: Optional[SpeakerRead] = None
    text: str = Field(..., min_length=1, max_length=8000)
    visibility: MessageVisibility = MessageVisibility.public
    audience: Optional[List[str]] = None


class SendTurnRequest(BaseModel):
    lines: List[SendLine] = Field(default_factory=list, max_length=20)
    respond: bool = True
    request_image: bool = False


class SelectVariantRequest(BaseModel):
    variant_id: UUID


class EditMessageRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=8000)


class TurnVariantList(BaseModel):
    items: List[TurnVariantRead]
