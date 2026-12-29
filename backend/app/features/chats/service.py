from fastapi import Depends
from typing_extensions import Annotated
import uuid

from app.core.dependencies import DbConn
from app.core.service_helper import SqlHelper
from app.features.chats import schemas


CHAT_DETAILS_SELECT = """
    SELECT
        ch.*,
        c.name AS character_name,
        c.visibility::text AS character_visibility,
        c.content_rating::text AS character_content_rating,
        COALESCE(c.chat_count, 0) AS character_chat_count,
        character_image.id AS character_image_asset_id,
        character_image.mime_type AS character_image_mime_type,
        character_image.status::text AS character_image_status,
        p.name AS persona_name,
        persona_avatar.id AS persona_avatar_asset_id,
        persona_avatar.mime_type AS persona_avatar_mime_type,
        persona_avatar.status::text AS persona_avatar_status
    FROM chats ch
    LEFT JOIN characters c ON ch.character_id = c.id
    LEFT JOIN assets character_image ON c.image_asset_id = character_image.id
    LEFT JOIN personas p ON ch.persona_id = p.id
    LEFT JOIN assets persona_avatar ON p.avatar_asset_id = persona_avatar.id
"""


class ChatService:
    def __init__(self, db: DbConn):
        self.db = db
        self.sql = SqlHelper(db)

    async def user_chats(self, user):
        user_id = user["id"]
        return await self.sql.fetch_all(
            CHAT_DETAILS_SELECT
            + """
            WHERE ch.user_id = $1
            ORDER BY ch.last_message_at DESC NULLS LAST, ch.created_at DESC
            """,
            user_id,
            model=schemas.ChatRead,
        )

    async def get_chat(self, chat_id: uuid.UUID, user):
        user_id = user["id"]
        return await self.sql.fetch_one(
            CHAT_DETAILS_SELECT + " WHERE ch.id = $1 AND ch.user_id = $2",
            chat_id,
            user_id,
            model=schemas.ChatRead,
            raise_404=True,
        )

    async def create_chat(self, chat, user):
        user_id = user["id"]
        data = {
            "user_id": user_id,
            **(chat.model_dump() if hasattr(chat, "model_dump") else chat),
        }
        row = await self.sql.insert(table="chats", data=data, model=schemas.ChatRow)
        return await self.get_chat(row.id, user)

    async def update_chat(self, chat, chat_id: uuid.UUID, user):
        user_id = user["id"]
        await self.sql.update(
            data=chat,
            model=schemas.ChatRow,
            where={"id": chat_id, "user_id": user_id},
            table="chats",
        )
        return await self.get_chat(chat_id, user)

    async def delete_chat(self, chat_id: uuid.UUID, user):
        user_id = user["id"]
        return await self.sql.delete(
            table="chats",
            where={"id": chat_id, "user_id": user_id},
        )


ChatSvc = Annotated[ChatService, Depends()]
