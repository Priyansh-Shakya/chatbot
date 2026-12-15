from pydantic import BaseModel
from uuid import UUID

from app.core.enums import LocaleStr, Theme
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel, EmailStr


# 1. Shared user-editable fields
class ProfileBase(BaseModel):
    name: str
    theme: Theme = Theme.MIDNIGHT
    locale: LocaleStr 
    adult_mode_enabled: bool = False


# 2. POST /me — only what the client is allowed to submit
class ProfileCreate(ProfileBase):
    pass


# 3. PATCH /me — all fields optional for partial updates
class ProfileUpdate(BaseModel):
    name: str | None = None
    theme: Theme | None = None
    locale: LocaleStr | None = None
    adult_mode_enabled: bool | None = None


# 4. GET /me (Response) — full DB row including server-managed fields
class ProfileRead(ProfileBase):
    id: UUID
    email: EmailStr
    plan_code: str
    age_confirmed_at: datetime | None = None
    created_at: datetime