import datetime
from fastapi import Depends
from typing_extensions import Annotated
import uuid

from app.core.dependencies import DbConn
from app.core.service_helper import SqlHelper
from app.features.profiles.schemas import ProfileRead, ProfileCreate


class ProfileService:
    def __init__(self, db: DbConn):
        self.db = db
        self.sql = SqlHelper(db)

    async def create_profile(self, user, profile):
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        row = await self.db.fetchrow("SELECT * FROM profiles WHERE id = $1", user_id)
        if row:
            return await self.update_profile(user, profile)

        payload = {
            "id": user_id,
            "email": user.get("email"),
            **(profile.model_dump() if profile else {})
        }
        return await self.sql.insert(data=payload, model=ProfileRead, table='profiles')
    
    async def user_profile(self, user):
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        row = await self.sql.fetch_one(
            "SELECT * FROM profiles WHERE id = $1",
            user_id,
            model=ProfileRead,
            raise_404=False,
        )
        if not row:
            email = user.get("email", "user@example.com")
            try:
                row = await self.sql.insert(
                    data={"id": user_id, "email": email, "locale": "en", "theme": "midnight", "adult_mode_enabled": False, "plan_code": "free"},
                    model=ProfileRead,
                    table="profiles"
                )
            except Exception:
                row = await self.sql.fetch_one("SELECT * FROM profiles WHERE id = $1", user_id, model=ProfileRead, raise_404=True)
        return row

    async def update_profile(self, user, profile):
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        return await self.sql.update(
            data=profile,
            model=ProfileRead,
            where={"id": user_id},
            table="profiles"
        )

    async def delete_profile(self, user):
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        return await self.sql.delete(
            table="profiles",
            where={"id": user_id}
        )

    async def user_age_confirm(self, user):
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        print("USER ID:", user_id)
        return await self.sql.update(
            data={
                "adult_mode_enabled": True,
                "age_confirmed_at": datetime.datetime.now(datetime.timezone.utc),
            },
            model=ProfileRead,
            where={"id": user_id},
            table="profiles"
        )

    async def get_user_usage(self, user):
        return {
            "messages": {"used": 0, "limit": 50},
            "images": {"used": 0, "limit": 5}
        }

ProfileSvc = Annotated[ProfileService, Depends()]
