import datetime
from fastapi import Depends
from typing_extensions import Annotated
import uuid

from app.core.dependencies import DbConn
from app.core.service_helper import SqlHelper
from app.features.personas.schemas import PersonaInput, PersonaUpdate, PersonaRead


class PersonaService:
    def __init__(self, db: DbConn):
        self.db = db
        self.sql = SqlHelper(db)

    @staticmethod
    def _with_avatar(persona: PersonaRead) -> PersonaRead:
        data = persona.model_dump()
        data["avatar"] = (
            {
                "id": persona.avatar_asset_id,
                "url": f"http://localhost:8000/api/v1/assets/file/{persona.avatar_asset_id}",
                "expires_at": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365),
                "mime_type": "image/png",
                "moderation_status": "approved",
            }
            if persona.avatar_asset_id
            else None
        )
        return PersonaRead.model_validate(data)

    async def list_personas(self, user) -> dict:
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        rows = await self.sql.fetch_all(
            "SELECT * FROM personas WHERE user_id = $1 ORDER BY is_default DESC, created_at ASC",
            user_id,
            model=PersonaRead
        )
        return {"items": [self._with_avatar(row) for row in rows]}

    async def create_persona(self, user, persona_in: PersonaInput) -> PersonaRead:
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]

        existing_count = await self.db.fetchval("SELECT COUNT(*) FROM personas WHERE user_id = $1", user_id)
        is_default = persona_in.is_default or (existing_count == 0)

        if is_default:
            await self.db.execute("UPDATE personas SET is_default = false WHERE user_id = $1", user_id)

        payload = {
            "user_id": user_id,
            "name": persona_in.name,
            "behavior": persona_in.behavior,
            "appearance": persona_in.appearance,
            "age": persona_in.age,
            "avatar_asset_id": persona_in.avatar_asset_id,
            "is_default": is_default,
        }
        persona = await self.sql.insert(data=payload, model=PersonaRead, table="personas")
        return self._with_avatar(persona)

    async def get_persona(self, user, persona_id: uuid.UUID) -> PersonaRead:
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        row = await self.sql.fetch_one(
            "SELECT * FROM personas WHERE id = $1 AND user_id = $2",
            persona_id,
            user_id,
            model=PersonaRead,
            raise_404=True
        )
        return self._with_avatar(row)

    async def update_persona(self, user, persona_id: uuid.UUID, persona_update: PersonaUpdate) -> PersonaRead:
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]

        await self.get_persona(user, persona_id)

        update_data = persona_update.model_dump(exclude_unset=True)
        if update_data.get("is_default") is True:
            await self.db.execute("UPDATE personas SET is_default = false WHERE user_id = $1", user_id)

        if not update_data:
            return await self.get_persona(user, persona_id)

        update_data["updated_at"] = datetime.datetime.now(datetime.timezone.utc)

        persona = await self.sql.update(
            data=update_data,
            model=PersonaRead,
            where={"id": persona_id, "user_id": user_id},
            table="personas"
        )
        return self._with_avatar(persona)

    async def delete_persona(self, user, persona_id: uuid.UUID) -> bool:
        user_id = uuid.UUID(str(user["id"])) if isinstance(user["id"], str) else user["id"]
        await self.get_persona(user, persona_id)
        return await self.sql.delete(
            table="personas",
            where={"id": persona_id, "user_id": user_id}
        )

PersonaSvc = Annotated[PersonaService, Depends()]
