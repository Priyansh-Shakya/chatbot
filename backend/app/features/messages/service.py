import logging
import os
from collections.abc import AsyncIterator
from typing import Any
from uuid import UUID, uuid4

from fastapi import Depends, HTTPException
from typing_extensions import Annotated

from app.core.ai_service.llm import request_llm
from app.core.ai_service.prompts import build_chat_prompt
from app.core.ai_service.stream import StreamEvent
from app.core.dependencies import DbConn
from app.features.messages import schemas


logger = logging.getLogger(__name__)


class MessageService:
    def __init__(self, db: DbConn):
        self.db = db

    async def _require_chat(self, chat_id: UUID, user_id: UUID) -> None:
        exists = await self.db.fetchval(
            "SELECT 1 FROM chats WHERE id = $1 AND user_id = $2",
            chat_id,
            user_id,
        )
        if not exists:
            raise HTTPException(status_code=404, detail="Chat not found")

    async def _require_turn(self, chat_id: UUID, turn_id: UUID, user_id: UUID) -> None:
        exists = await self.db.fetchval(
            """
            SELECT 1
            FROM turns t
            JOIN chats c ON c.id = t.chat_id
            WHERE t.id = $1 AND t.chat_id = $2 AND c.user_id = $3
            """,
            turn_id,
            chat_id,
            user_id,
        )
        if not exists:
            raise HTTPException(status_code=404, detail="Turn not found")

    @staticmethod
    def _group_turn_rows(rows: list[Any]) -> list[dict[str, Any]]:
        turns: dict[UUID, dict[str, Any]] = {}
        for row in rows:
            data = dict(row)
            turn_id = data["id"]
            turn = turns.setdefault(
                turn_id,
                {
                    "id": turn_id,
                    "chat_id": data["chat_id"],
                    "position": data["position"],
                    "initiated_by": data["initiated_by"],
                    "variant_count": data["variant_count"],
                    "selected_variant": None,
                    "created_at": data["created_at"],
                },
            )
            if data["variant_id"] is None:
                continue

            variant = turn["selected_variant"]
            if variant is None:
                variant = {
                    "id": data["variant_id"],
                    "index": data["variant_idx"],
                    "is_selected": True,
                    "messages": [],
                    "model": data["variant_model"],
                    "created_at": data["variant_created_at"],
                }
                turn["selected_variant"] = variant

            if data["message_id"] is not None:
                variant["messages"].append(
                    {
                        "id": data["message_id"],
                        "speaker": {
                            "type": data["speaker"],
                            "member_id": data["member_id"],
                            "name": data["speaker_name"],
                        },
                        "author": data["author"],
                        "text": data["text"],
                        "visibility": data["visibility"],
                        "audience": data["audience"],
                        "edited": data["edited"],
                        "position": data["message_position"],
                        "created_at": data["message_created_at"],
                    }
                )
        return list(turns.values())

    @staticmethod
    def _turns_query() -> str:
        return """
            WITH page AS (
                SELECT
                    t.*,
                    (SELECT count(*) FROM turn_variants tv WHERE tv.turn_id = t.id) AS variant_count
                FROM turns t
                WHERE t.chat_id = $1
                  AND ($2::integer IS NULL OR t.position > $2)
                  AND ($4::uuid IS NULL OR t.id = $4)
                ORDER BY t.position ASC
                LIMIT $3
            )
            SELECT
                t.id,
                t.chat_id,
                t.position,
                t.initiated_by,
                t.variant_count,
                t.created_at,
                v.id AS variant_id,
                v.idx AS variant_idx,
                v.model AS variant_model,
                v.created_at AS variant_created_at,
                m.id AS message_id,
                m.position AS message_position,
                m.author,
                m.speaker,
                m.member_id,
                m.speaker_name,
                m.text,
                m.visibility,
                m.audience,
                m.edited,
                m.created_at AS message_created_at
            FROM page t
            LEFT JOIN turn_variants v ON v.id = t.selected_variant_id AND v.turn_id = t.id
            LEFT JOIN messages m ON m.variant_id = v.id
            ORDER BY t.position ASC, m.position ASC
        """

    async def list_turns(
        self,
        chat_id: UUID,
        user_id: UUID,
        limit: int,
        cursor: str | None,
    ) -> schemas.TurnPage:
        await self._require_chat(chat_id, user_id)
        if cursor is not None and not cursor.isdecimal():
            raise HTTPException(status_code=400, detail="Cursor must be a turn position")
        after_position = int(cursor) if cursor is not None else None
        rows = await self.db.fetch(
            self._turns_query(),
            chat_id,
            after_position,
            limit + 1,
            None,
        )
        turns = self._group_turn_rows(rows)
        has_more = len(turns) > limit
        items = turns[:limit]
        next_cursor = str(items[-1]["position"]) if has_more and items else None
        return schemas.TurnPage(items=items, next_cursor=next_cursor)

    async def delete_turn_and_following(
        self,
        chat_id: UUID,
        turn_id: UUID,
        user_id: UUID,
    ) -> None:
        position = await self.db.fetchval(
            """
            SELECT t.position
            FROM turns t
            JOIN chats c ON c.id = t.chat_id
            WHERE t.id = $1 AND t.chat_id = $2 AND c.user_id = $3
            """,
            turn_id,
            chat_id,
            user_id,
        )
        if position is None:
            raise HTTPException(status_code=404, detail="Turn not found")
        await self.db.execute(
            "DELETE FROM turns WHERE chat_id = $1 AND position >= $2",
            chat_id,
            position,
        )

    async def send_turn(
        self,
        user: dict[str, Any],
        chat_id: UUID,
        request: schemas.SendTurnRequest,
    ) -> schemas.TurnRead:
        if not request.lines:
            raise HTTPException(status_code=400, detail="At least one message line is required")

        user_id = UUID(str(user["id"]))
        async with self.db.transaction():
            chat = await self.db.fetchrow(
                """
                SELECT ch.character_id, p.name AS persona_name
                FROM chats ch
                LEFT JOIN personas p ON p.id = ch.persona_id
                WHERE ch.id = $1 AND ch.user_id = $2
                FOR UPDATE OF ch
                """,
                chat_id,
                user_id,
            )
            if chat is None:
                raise HTTPException(status_code=404, detail="Chat not found")

            position = await self.db.fetchval(
                "SELECT COALESCE(MAX(position), 0) + 1 FROM turns WHERE chat_id = $1",
                chat_id,
            )
            turn = await self.db.fetchrow(
                """
                INSERT INTO turns (chat_id, position, initiated_by)
                VALUES ($1, $2, $3::turn_initiator)
                RETURNING id, chat_id, position, initiated_by, created_at
                """,
                chat_id,
                position,
                schemas.TurnInitiator.user.value,
            )
            variant = await self.db.fetchrow(
                """
                INSERT INTO turn_variants (turn_id, idx)
                VALUES ($1, 1)
                RETURNING id, idx, model, created_at
                """,
                turn["id"],
            )
            await self.db.execute(
                "UPDATE turns SET selected_variant_id = $1 WHERE id = $2",
                variant["id"],
                turn["id"],
            )

            messages = []
            for message_position, line in enumerate(request.lines, start=1):
                speaker = line.speaker
                speaker_type = speaker.type if speaker else schemas.SpeakerType.persona
                member_id = speaker.member_id if speaker else None
                speaker_name = speaker.name if speaker else None

                if member_id is not None:
                    if speaker_type != schemas.SpeakerType.member:
                        raise HTTPException(
                            status_code=422,
                            detail="member_id can only be used with a member speaker",
                        )
                    member_name = await self.db.fetchval(
                        """
                        SELECT name
                        FROM character_members
                        WHERE id = $1 AND character_id = $2
                        """,
                        member_id,
                        chat["character_id"],
                    )
                    if member_name is None:
                        raise HTTPException(
                            status_code=422,
                            detail="Speaker member does not belong to this chat's character",
                        )
                    speaker_name = speaker_name or member_name
                elif speaker_type == schemas.SpeakerType.persona:
                    speaker_name = speaker_name or chat["persona_name"]

                message = await self.db.fetchrow(
                    """
                    INSERT INTO messages (
                        variant_id, position, author, speaker, member_id,
                        speaker_name, text, visibility, audience
                    )
                    VALUES (
                        $1, $2, $3::msg_author, $4::speaker_type, $5,
                        $6, $7, $8::msg_visibility, $9
                    )
                    RETURNING id, position, author, speaker, member_id,
                              speaker_name, text, visibility, audience, edited, created_at
                    """,
                    variant["id"],
                    message_position,
                    schemas.MessageAuthor.user.value,
                    speaker_type.value,
                    member_id,
                    speaker_name,
                    line.text,
                    line.visibility.value,
                    line.audience,
                )
                messages.append(
                    {
                        "id": message["id"],
                        "speaker": {
                            "type": message["speaker"],
                            "member_id": message["member_id"],
                            "name": message["speaker_name"],
                        },
                        "author": message["author"],
                        "text": message["text"],
                        "visibility": message["visibility"],
                        "audience": message["audience"],
                        "edited": message["edited"],
                        "position": message["position"],
                        "created_at": message["created_at"],
                    }
                )

            await self.db.execute(
                """
                UPDATE chats
                SET last_message_at = NOW(),
                    last_message_preview = $1,
                    message_count = message_count + $2
                WHERE id = $3
                """,
                request.lines[-1].text[:200],
                len(messages),
                chat_id,
            )

        return schemas.TurnRead(
            id=turn["id"],
            chat_id=turn["chat_id"],
            position=turn["position"],
            initiated_by=turn["initiated_by"],
            variant_count=1,
            selected_variant={
                "id": variant["id"],
                "index": variant["idx"],
                "is_selected": True,
                "messages": messages,
                "model": variant["model"],
                "created_at": variant["created_at"],
            },
            created_at=turn["created_at"],
        )

    async def stream_ai_response(
        self,
        chat_id: UUID,
        user_id: UUID,
    ) -> AsyncIterator[StreamEvent]:
        turn_id: UUID | None = None
        response_saved = False

        try:
            prompt = await build_chat_prompt(self.db, chat_id)
            chat = await self.db.fetchrow(
                """
                SELECT c.name AS character_name
                FROM chats ch
                JOIN characters c ON c.id = ch.character_id
                WHERE ch.id = $1 AND ch.user_id = $2
                """,
                chat_id,
                user_id,
            )
            if chat is None:
                raise HTTPException(status_code=404, detail="Chat not found")

            member = await self.db.fetchrow(
                """
                SELECT id, name
                FROM character_members
                WHERE character_id = (
                    SELECT character_id FROM chats WHERE id = $1 AND user_id = $2
                )
                  AND present_at_start = TRUE
                ORDER BY sort_order ASC, id ASC
                LIMIT 1
                """,
                chat_id,
                user_id,
            )
            if member is not None:
                speaker = {
                    "type": schemas.SpeakerType.member.value,
                    "member_id": member["id"],
                    "name": member["name"],
                }
            else:
                speaker = {
                    "type": schemas.SpeakerType.narrator.value,
                    "member_id": None,
                    "name": chat["character_name"],
                }

            try:
                provider = int(os.getenv("LLM_PROVIDER", "1"))
            except ValueError as error:
                raise RuntimeError("LLM_PROVIDER must be 1 (OpenRouter) or 2 (Pollinations AI)") from error
            if provider not in (1, 2):
                raise RuntimeError("LLM_PROVIDER must be 1 (OpenRouter) or 2 (Pollinations AI)")

            model_env = "OPENROUTER_MODEL" if provider == 1 else "POLLINATION_MODEL"
            model = os.getenv(model_env)

            async with self.db.transaction():
                locked_chat = await self.db.fetchrow(
                    """
                    SELECT id
                    FROM chats
                    WHERE id = $1 AND user_id = $2
                    FOR UPDATE
                    """,
                    chat_id,
                    user_id,
                )
                if locked_chat is None:
                    raise HTTPException(status_code=404, detail="Chat not found")
                position = await self.db.fetchval(
                    "SELECT COALESCE(MAX(position), 0) + 1 FROM turns WHERE chat_id = $1",
                    chat_id,
                )
                turn = await self.db.fetchrow(
                    """
                    INSERT INTO turns (chat_id, position, initiated_by)
                    VALUES ($1, $2, $3::turn_initiator)
                    RETURNING id, chat_id, position, initiated_by, created_at
                    """,
                    chat_id,
                    position,
                    schemas.TurnInitiator.ai.value,
                )
                turn_id = turn["id"]
                variant = await self.db.fetchrow(
                    """
                    INSERT INTO turn_variants (turn_id, idx, model)
                    VALUES ($1, 1, $2)
                    RETURNING id, idx, model, created_at
                    """,
                    turn_id,
                    model,
                )
                await self.db.execute(
                    "UPDATE turns SET selected_variant_id = $1 WHERE id = $2",
                    variant["id"],
                    turn_id,
                )

            message_id = uuid4()
            yield StreamEvent(
                event="turn.started",
                data={
                    "turn_id": turn_id,
                    "variant_id": variant["id"],
                    "variant_index": variant["idx"],
                },
            )
            yield StreamEvent(
                event="line.started",
                data={
                    "message_id": message_id,
                    "speaker": speaker,
                    "visibility": schemas.MessageVisibility.public.value,
                },
            )

            text_parts: list[str] = []
            async for chunk in request_llm(provider, prompt):
                if not chunk:
                    continue
                text_parts.append(chunk)
                yield StreamEvent(
                    event="line.delta",
                    data={"message_id": message_id, "text": chunk},
                )

            response_text = "".join(text_parts).strip()
            if not response_text:
                raise RuntimeError("The language model returned an empty response")

            async with self.db.transaction():
                message = await self.db.fetchrow(
                    """
                    INSERT INTO messages (
                        id, variant_id, position, author, speaker, member_id,
                        speaker_name, text, visibility
                    )
                    VALUES (
                        $1, $2, 1, $3::msg_author, $4::speaker_type, $5, $6, $7,
                        $8::msg_visibility
                    )
                    RETURNING id, position, author, speaker, member_id,
                              speaker_name, text, visibility, audience, edited, created_at
                    """,
                    message_id,
                    variant["id"],
                    schemas.MessageAuthor.ai.value,
                    speaker["type"],
                    speaker["member_id"],
                    speaker["name"],
                    response_text,
                    schemas.MessageVisibility.public.value,
                )
                await self.db.execute(
                    """
                    UPDATE chats
                    SET last_message_at = NOW(),
                        last_message_preview = $1,
                        message_count = message_count + 1
                    WHERE id = $2
                    """,
                    response_text[:200],
                    chat_id,
                )
            response_saved = True

            saved_message = {
                "id": message["id"],
                "speaker": {
                    "type": message["speaker"],
                    "member_id": message["member_id"],
                    "name": message["speaker_name"],
                },
                "author": message["author"],
                "text": message["text"],
                "visibility": message["visibility"],
                "audience": message["audience"],
                "edited": message["edited"],
                "position": message["position"],
                "created_at": message["created_at"],
            }
            saved_turn = schemas.TurnRead(
                id=turn["id"],
                chat_id=turn["chat_id"],
                position=turn["position"],
                initiated_by=turn["initiated_by"],
                variant_count=1,
                selected_variant={
                    "id": variant["id"],
                    "index": variant["idx"],
                    "is_selected": True,
                    "messages": [saved_message],
                    "model": variant["model"],
                    "created_at": variant["created_at"],
                },
                created_at=turn["created_at"],
            )
            yield StreamEvent(
                event="line.completed",
                data={"message_id": message_id, "text": response_text},
            )
            yield StreamEvent(
                event="turn.completed",
                data={"turn": saved_turn},
            )
        except Exception:
            logger.exception("AI response generation failed for chat %s", chat_id)
            yield StreamEvent(
                event="error",
                data={
                    "code": "generation_failed",
                    "message": "AI response generation failed. Please try again.",
                },
            )
        finally:
            if turn_id is not None and not response_saved:
                await self.db.execute(
                    "DELETE FROM turns WHERE id = $1 AND chat_id = $2",
                    turn_id,
                    chat_id,
                )


    async def list_variants(
        self,
        chat_id: UUID,
        turn_id: UUID,
        user_id: UUID,
    ) -> schemas.TurnVariantList:
        await self._require_turn(chat_id, turn_id, user_id)
        rows = await self.db.fetch(
            """
            SELECT
                v.id,
                v.idx,
                v.model,
                v.created_at,
                (v.id = t.selected_variant_id) AS is_selected,
                m.id AS message_id,
                m.position AS message_position,
                m.author,
                m.speaker,
                m.member_id,
                m.speaker_name,
                m.text,
                m.visibility,
                m.audience,
                m.edited,
                m.created_at AS message_created_at
            FROM turn_variants v
            JOIN turns t ON t.id = v.turn_id
            LEFT JOIN messages m ON m.variant_id = v.id
            WHERE t.id = $1 AND t.chat_id = $2
            ORDER BY v.idx ASC, m.position ASC
            """,
            turn_id,
            chat_id,
        )
        variants: dict[UUID, dict[str, Any]] = {}
        for row in rows:
            data = dict(row)
            variant = variants.setdefault(
                data["id"],
                {
                    "id": data["id"],
                    "index": data["idx"],
                    "is_selected": data["is_selected"],
                    "messages": [],
                    "model": data["model"],
                    "created_at": data["created_at"],
                },
            )
            if data["message_id"] is not None:
                variant["messages"].append(
                    {
                        "id": data["message_id"],
                        "speaker": {
                            "type": data["speaker"],
                            "member_id": data["member_id"],
                            "name": data["speaker_name"],
                        },
                        "author": data["author"],
                        "text": data["text"],
                        "visibility": data["visibility"],
                        "audience": data["audience"],
                        "edited": data["edited"],
                        "position": data["message_position"],
                        "created_at": data["message_created_at"],
                    }
                )
        return schemas.TurnVariantList(items=list(variants.values()))

    async def select_variant(
        self,
        chat_id: UUID,
        turn_id: UUID,
        variant_id: UUID,
        user_id: UUID,
    ) -> schemas.TurnRead:
        await self._require_turn(chat_id, turn_id, user_id)
        updated_id = await self.db.fetchval(
            """
            UPDATE turns t
            SET selected_variant_id = $1
            WHERE t.id = $2
              AND t.chat_id = $3
              AND EXISTS (
                  SELECT 1 FROM turn_variants v
                  WHERE v.id = $1 AND v.turn_id = t.id
              )
            RETURNING t.id
            """,
            variant_id,
            turn_id,
            chat_id,
        )
        if updated_id is None:
            raise HTTPException(status_code=404, detail="Turn variant not found")
        rows = await self.db.fetch(self._turns_query(), chat_id, None, 1, turn_id)
        turns = self._group_turn_rows(rows)
        if not turns:
            raise HTTPException(status_code=404, detail="Turn not found")
        turn = turns[0]
        return schemas.TurnRead.model_validate(turn)

    async def edit_message(
        self,
        chat_id: UUID,
        message_id: UUID,
        user_id: UUID,
        text: str,
    ) -> schemas.MessageRead:
        row = await self.db.fetchrow(
            """
            UPDATE messages m
            SET text = $1, edited = TRUE
            FROM turn_variants v, turns t, chats c
            WHERE m.id = $2
              AND m.variant_id = v.id
              AND v.turn_id = t.id
              AND t.chat_id = $3
              AND c.id = t.chat_id
              AND c.user_id = $4
            RETURNING m.*
            """,
            text,
            message_id,
            chat_id,
            user_id,
        )
        if row is None:
            raise HTTPException(status_code=404, detail="Message not found")
        message = dict(row)
        return schemas.MessageRead(
            id=message["id"],
            speaker={
                "type": message["speaker"],
                "member_id": message["member_id"],
                "name": message["speaker_name"],
            },
            author=message["author"],
            text=message["text"],
            visibility=message["visibility"],
            audience=message["audience"],
            edited=message["edited"],
            position=message["position"],
            created_at=message["created_at"],
        )


MessageSvc = Annotated[MessageService, Depends()]
