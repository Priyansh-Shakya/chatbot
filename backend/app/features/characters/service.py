import datetime
from fastapi import Depends, HTTPException, status
from typing_extensions import Annotated
import uuid

from app.core.dependencies import DbConn
from app.core.service_helper import SqlHelper
from app.features.characters.schemas import (
    CharacterCreate,
    CharacterUpdate,
    CharacterMemberInput,
    CharacterMemberUpdate,
    CharacterDetail,
    CharacterSummary,
    CharacterPage,
    CharacterMember,
    ContentRating,
    Visibility,
    CharacterStatus,
)


class CharacterService:
    def __init__(self, db: DbConn):
        self.db = db
        self.sql = SqlHelper(db)

    async def _format_character_summary(self, char_row: dict, user_id: uuid.UUID | None) -> dict:
        creator_row = await self.db.fetchrow(
            "SELECT id, name FROM profiles WHERE id = $1", char_row["creator_id"]
        )
        is_favorite = False
        if user_id:
            fav = await self.db.fetchrow(
                "SELECT 1 FROM character_favorites WHERE user_id = $1 AND character_id = $2",
                user_id,
                char_row["id"],
            )
            is_favorite = fav is not None

        image_ref = None
        if char_row.get("image_asset_id"):
            img_id = char_row["image_asset_id"]
            image_ref = {
                "id": img_id,
                "url": f"http://localhost:8000/api/v1/assets/file/{img_id}",
                "expires_at": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365),
                "mime_type": "image/png",
                "moderation_status": "approved",
            }

        return {
            "id": char_row["id"],
            "name": char_row["name"],
            "image": image_ref,
            "tagline": char_row.get("tagline", ""),
            "content_rating": char_row.get("content_rating", "general"),
            "visibility": char_row.get("visibility", "public"),
            "status": char_row.get("status", "active"),
            "tags": [],
            "creator": {
                "id": creator_row["id"] if creator_row else char_row["creator_id"],
                "name": creator_row["name"] if creator_row else "Unknown",
                "avatar": None,
            },
            "chat_count": char_row.get("chat_count", 0),
            "favorite_count": char_row.get("favorite_count", 0),
            "is_favorite": is_favorite,
            "created_at": char_row.get("created_at"),
        }

    async def _format_character_detail(self, char_row: dict, user_id: uuid.UUID | None) -> CharacterDetail:
        summary = await self._format_character_summary(char_row, user_id)
        member_rows = await self.db.fetch(
            "SELECT * FROM character_members WHERE character_id = $1 ORDER BY sort_order ASC",
            char_row["id"],
        )
        members = [
            {
                "id": m["id"],
                "name": m["name"],
                "avatar": {
                    "id": m["avatar_asset_id"],
                    "url": f"http://localhost:8000/api/v1/assets/file/{m['avatar_asset_id']}",
                    "expires_at": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365),
                    "mime_type": "image/png",
                    "moderation_status": "approved",
                } if m.get("avatar_asset_id") else None,
                "age": m["age"],
                "appearance": m.get("appearance", ""),
                "personality": m.get("personality"),
                "behavior": m.get("behavior"),
                "sort_order": m.get("sort_order", 0),
                "present_at_start": m.get("present_at_start", True),
            }
            for m in member_rows
        ]
        is_owner = user_id is not None and char_row["creator_id"] == user_id

        return CharacterDetail(
            **summary,
            scenario=char_row.get("scenario", ""),
            greeting=char_row.get("greeting", ""),
            example_dialogue=char_row.get("example_dialogue"),
            members=members,
            is_owner=is_owner,
            updated_at=char_row.get("updated_at") or char_row.get("created_at"),
        )

    async def browse_characters(self, user: dict | None, q: str | None, tag: list[str] | None, rating: ContentRating | None, sort: str, creator_id: uuid.UUID | None, limit: int, cursor: str | None) -> CharacterPage:
        user_id = uuid.UUID(str(user["id"])) if user and user.get("id") else None

        query = "SELECT * FROM characters WHERE visibility = 'public' AND status = 'active'"
        params = []
        idx = 1

        if q:
            query += f" AND (name ILIKE ${idx} OR tagline ILIKE ${idx})"
            params.append(f"%{q}%")
            idx += 1

        if rating:
            query += f" AND content_rating = ${idx}"
            params.append(rating.value)
            idx += 1

        if creator_id:
            query += f" AND creator_id = ${idx}"
            params.append(creator_id)
            idx += 1

        if sort == "popular":
            query += " ORDER BY favorite_count DESC, created_at DESC"
        elif sort == "new":
            query += " ORDER BY created_at DESC"
        else:  # trending
            query += " ORDER BY chat_count DESC, created_at DESC"

        query += f" LIMIT ${idx}"
        params.append(limit)

        rows = await self.db.fetch(query, *params)
        items = []
        for r in rows:
            summary_dict = await self._format_character_summary(dict(r), user_id)
            items.append(CharacterSummary(**summary_dict))

        return CharacterPage(items=items, next_cursor=None)

    async def list_my_characters(self, user: dict, limit: int, cursor: str | None) -> CharacterPage:
        user_id = uuid.UUID(str(user["id"]))
        rows = await self.db.fetch(
            "SELECT * FROM characters WHERE creator_id = $1 ORDER BY created_at DESC LIMIT $2",
            user_id,
            limit,
        )
        items = []
        for r in rows:
            summary_dict = await self._format_character_summary(dict(r), user_id)
            items.append(CharacterSummary(**summary_dict))
        return CharacterPage(items=items, next_cursor=None)

    async def list_my_favorites(self, user: dict, limit: int, cursor: str | None) -> CharacterPage:
        user_id = uuid.UUID(str(user["id"]))
        rows = await self.db.fetch(
            """
            SELECT c.* FROM characters c
            JOIN character_favorites f ON c.id = f.character_id
            WHERE f.user_id = $1
            ORDER BY f.created_at DESC
            LIMIT $2
            """,
            user_id,
            limit,
        )
        items = []
        for r in rows:
            summary_dict = await self._format_character_summary(dict(r), user_id)
            items.append(CharacterSummary(**summary_dict))
        return CharacterPage(items=items, next_cursor=None)

    async def create_character(self, user: dict, data: CharacterCreate) -> CharacterDetail:
        user_id = uuid.UUID(str(user["id"]))
        char_id = uuid.uuid4()
        now = datetime.datetime.now(datetime.timezone.utc)

        await self.db.execute(
            """
            INSERT INTO characters (id, creator_id, name, tagline, scenario, greeting, example_dialogue, image_asset_id, content_rating, visibility, status, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
            """,
            char_id,
            user_id,
            data.name,
            data.tagline,
            data.scenario,
            data.greeting,
            data.example_dialogue,
            data.image_asset_id,
            data.content_rating.value,
            data.visibility.value,
            "active",
            now,
        )

        for m in data.members:
            await self.db.execute(
                """
                INSERT INTO character_members (id, character_id, name, avatar_asset_id, age, appearance, personality, behavior, sort_order, present_at_start)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                """,
                uuid.uuid4(),
                char_id,
                m.name,
                m.avatar_asset_id,
                m.age,
                m.appearance,
                m.personality,
                m.behavior,
                m.sort_order,
                m.present_at_start,
            )

        char_row = await self.db.fetchrow("SELECT * FROM characters WHERE id = $1", char_id)
        return await self._format_character_detail(dict(char_row), user_id)

    async def get_character(self, user: dict | None, character_id: uuid.UUID) -> CharacterDetail:
        user_id = uuid.UUID(str(user["id"])) if user and user.get("id") else None
        char_row = await self.db.fetchrow("SELECT * FROM characters WHERE id = $1", character_id)
        if not char_row:
            raise HTTPException(status_code=404, detail="Character not found")
        return await self._format_character_detail(dict(char_row), user_id)

    async def update_character(self, user: dict, character_id: uuid.UUID, data: CharacterUpdate) -> CharacterDetail:
        user_id = uuid.UUID(str(user["id"]))
        char_row = await self.db.fetchrow("SELECT * FROM characters WHERE id = $1 AND creator_id = $2", character_id, user_id)
        if not char_row:
            raise HTTPException(status_code=404, detail="Character not found or not owned by user")

        update_dict = data.model_dump(exclude_unset=True)
        # Tags are not backed by a character-table column or tag join table in the current schema.
        update_dict.pop("tag_slugs", None)
        if "content_rating" in update_dict and isinstance(update_dict["content_rating"], ContentRating):
            update_dict["content_rating"] = update_dict["content_rating"].value
        if "visibility" in update_dict and isinstance(update_dict["visibility"], Visibility):
            update_dict["visibility"] = update_dict["visibility"].value

        if update_dict:
            update_dict["updated_at"] = datetime.datetime.now(datetime.timezone.utc)
            set_clauses = [f"{k} = ${i}" for i, k in enumerate(update_dict.keys(), start=3)]
            query = f"UPDATE characters SET {', '.join(set_clauses)} WHERE id = $1 AND creator_id = $2 RETURNING *"
            char_row = await self.db.fetchrow(query, character_id, user_id, *update_dict.values())

        return await self._format_character_detail(dict(char_row), user_id)

    async def delete_character(self, user: dict, character_id: uuid.UUID) -> bool:
        user_id = uuid.UUID(str(user["id"]))
        res = await self.db.execute("DELETE FROM characters WHERE id = $1 AND creator_id = $2", character_id, user_id)
        if res == "DELETE 0":
            raise HTTPException(status_code=404, detail="Character not found or not owned by user")
        return True

    async def favorite_character(self, user: dict, character_id: uuid.UUID) -> bool:
        user_id = uuid.UUID(str(user["id"]))
        await self.db.execute(
            "INSERT INTO character_favorites (user_id, character_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            user_id,
            character_id,
        )
        await self.db.execute(
            "UPDATE characters SET favorite_count = (SELECT count(*) FROM character_favorites WHERE character_id = $1) WHERE id = $1",
            character_id,
        )
        return True

    async def unfavorite_character(self, user: dict, character_id: uuid.UUID) -> bool:
        user_id = uuid.UUID(str(user["id"]))
        await self.db.execute(
            "DELETE FROM character_favorites WHERE user_id = $1 AND character_id = $2",
            user_id,
            character_id,
        )
        await self.db.execute(
            "UPDATE characters SET favorite_count = (SELECT count(*) FROM character_favorites WHERE character_id = $1) WHERE id = $1",
            character_id,
        )
        return True

    async def add_character_member(self, user: dict, character_id: uuid.UUID, member_in: CharacterMemberInput) -> CharacterMember:
        user_id = uuid.UUID(str(user["id"]))
        char_row = await self.db.fetchrow("SELECT * FROM characters WHERE id = $1 AND creator_id = $2", character_id, user_id)
        if not char_row:
            raise HTTPException(status_code=404, detail="Character not found or not owned by user")

        member_id = uuid.uuid4()
        await self.db.execute(
            """
            INSERT INTO character_members (id, character_id, name, avatar_asset_id, age, appearance, personality, behavior, sort_order, present_at_start)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            """,
            member_id,
            character_id,
            member_in.name,
            member_in.avatar_asset_id,
            member_in.age,
            member_in.appearance,
            member_in.personality,
            member_in.behavior,
            member_in.sort_order,
            member_in.present_at_start,
        )
        m_row = await self.db.fetchrow("SELECT * FROM character_members WHERE id = $1", member_id)
        return CharacterMember(
            id=m_row["id"],
            name=m_row["name"],
            avatar={
                "id": m_row["avatar_asset_id"],
                "url": f"http://localhost:8000/api/v1/assets/file/{m_row['avatar_asset_id']}",
                "expires_at": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365),
                "mime_type": "image/png",
                "moderation_status": "approved",
            } if m_row.get("avatar_asset_id") else None,
            age=m_row["age"],
            appearance=m_row.get("appearance", ""),
            personality=m_row.get("personality"),
            behavior=m_row.get("behavior"),
            sort_order=m_row.get("sort_order", 0),
            present_at_start=m_row.get("present_at_start", True),
        )

    async def update_character_member(self, user: dict, character_id: uuid.UUID, member_id: uuid.UUID, member_update: CharacterMemberUpdate) -> CharacterMember:
        user_id = uuid.UUID(str(user["id"]))
        char_row = await self.db.fetchrow("SELECT * FROM characters WHERE id = $1 AND creator_id = $2", character_id, user_id)
        if not char_row:
            raise HTTPException(status_code=404, detail="Character card not found or not owned by user")

        update_dict = member_update.model_dump(exclude_unset=True)
        if update_dict:
            set_clauses = [f"{k} = ${i}" for i, k in enumerate(update_dict.keys(), start=3)]
            query = f"UPDATE character_members SET {', '.join(set_clauses)} WHERE id = $1 AND character_id = $2 RETURNING *"
            m_row = await self.db.fetchrow(query, member_id, character_id, *update_dict.values())
            if not m_row:
                raise HTTPException(status_code=404, detail="Member not found")
        else:
            m_row = await self.db.fetchrow("SELECT * FROM character_members WHERE id = $1 AND character_id = $2", member_id, character_id)
            if not m_row:
                raise HTTPException(status_code=404, detail="Member not found")

        return CharacterMember(
            id=m_row["id"],
            name=m_row["name"],
            avatar={
                "id": m_row["avatar_asset_id"],
                "url": f"http://localhost:8000/api/v1/assets/file/{m_row['avatar_asset_id']}",
                "expires_at": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365),
                "mime_type": "image/png",
                "moderation_status": "approved",
            } if m_row.get("avatar_asset_id") else None,
            age=m_row["age"],
            appearance=m_row.get("appearance", ""),
            personality=m_row.get("personality"),
            behavior=m_row.get("behavior"),
            sort_order=m_row.get("sort_order", 0),
            present_at_start=m_row.get("present_at_start", True),
        )

    async def delete_character_member(self, user: dict, character_id: uuid.UUID, member_id: uuid.UUID) -> bool:
        user_id = uuid.UUID(str(user["id"]))
        char_row = await self.db.fetchrow("SELECT * FROM characters WHERE id = $1 AND creator_id = $2", character_id, user_id)
        if not char_row:
            raise HTTPException(status_code=404, detail="Character not found or not owned by user")

        res = await self.db.execute("DELETE FROM character_members WHERE id = $1 AND character_id = $2", member_id, character_id)
        if res == "DELETE 0":
            raise HTTPException(status_code=404, detail="Member not found")
        return True

    async def list_tags(self, kind: str | None) -> dict:
        return {"items": []}

CharacterSvc = Annotated[CharacterService, Depends()]
