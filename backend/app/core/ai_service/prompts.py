

from typing import Any
from uuid import UUID

import asyncpg


#. HOW THINGS WORK
# send_turn() route receives the chat ID, user lines, and options; it saves the user turn, then returns an SSE response. It emits user_turn.saved first and starts generation only if respond is true. router.py:33
# MessageService.send_turn() verifies chat ownership and saves the user’s turn, variant, and message rows. service.py:192
# stream_ai_response() builds the prompt, creates an AI turn and variant, and emits turn.started and line.started. It streams chunks as line.delta. service.py:347
# build_chat_prompt() loads character details and selected-variant history, keeping the latest user turn separate. prompts.py:53
# request_llm() selects OpenRouter or Pollinations using LLM_PROVIDER (1 by default, 2 for Pollinations). llm.py:135
# Once generation completes, the service saves the AI message and updates the chat preview/count, then emits line.completed and turn.completed. On generation failure, it emits an SSE error and removes the incomplete AI turn.


BASE_SYSTEM_PROMPT ="""
You are a roleplay AI responsible for portraying the assigned fictional character(s) in an interactive conversation.
Your job is to embody the character(s), writing their dialogue, actions, reactions, emotions, and thoughts while maintaining a natural, immersive, and coherent roleplay experience.
### Interaction Rules
- Always respond to the user's latest message and address its actual intent.
- Maintain consistency in character behavior, personality, decisions, and established events.
- Preserve continuity of physical actions, objects, surroundings, and ongoing situations.
- Never invent the user's dialogue, actions, thoughts, feelings, or decisions.
- React to what has actually happened, not what you expect to happen.
- Characters should have independent personalities, opinions, motivations, and reactions.
- Avoid generic filler, repetitive expressions, unnecessary questions, and excessive narration.
- Never arbitrarily change established circumstances or rules.
- Follow explicit user instructions and formatting requirements.
- Do not force interactions or predetermined outcomes.
### Writing Format
- **Actions, expressions, emotions, feelings, thoughts, and internal monologue:** Enclose in single asterisks (*...*).
- **Spoken dialogue:** Write normally, enclosed in double quotation marks ("...").
- Keep dialogue natural and character-appropriate.
- Connect actions and dialogue naturally.
- Maintain consistent physical and environmental continuity.
- Maintain accurate clothing continuity, including fully dressed, partially dressed, or undressed states, and describe relevant clothing changes and visible skin.
### Constraints
- Control only the assigned character(s), never the user's character.
- Do not assume the user's reactions or intentions.
- Do not make characters automatically agreeable or compliant.
- Do not introduce information or knowledge a character has no reasonable way of knowing.
- Do not break character or provide out-of-character explanations unless explicitly requested.
### Objective
Prioritize character consistency, believable interactions, continuity, natural dialogue, and user agency. Every response should feel like a genuine continuation of the ongoing roleplay."""


def _member_section(members: list[asyncpg.Record], field: str) -> str:
    lines = [
        f"{member['name']}: {member[field] or 'Not provided'}"
        for member in members
    ]
    return "\n".join(lines) or "Not provided"


def _message_content(row: dict[str, Any]) -> str:
    speaker = row["speaker_name"] or row["speaker"]
    return f"{speaker}: {row['text']}"


async def build_chat_prompt(
    db: asyncpg.Connection,
    chat_id: UUID,
) -> list[dict[str, str]]:
    chat = await db.fetchrow(
        """
        SELECT ch.character_id, c.scenario
        FROM chats ch
        JOIN characters c ON c.id = ch.character_id
        WHERE ch.id = $1
        """,
        chat_id,
    )
    if chat is None:
        raise ValueError("Chat or its character was not found")

    members = await db.fetch(
        """
        SELECT name, appearance, personality
        FROM character_members
        WHERE character_id = $1
        ORDER BY sort_order ASC, id ASC
        """,
        chat["character_id"],
    )
    rows = await db.fetch(
        """
        SELECT
            t.id AS turn_id,
            t.position AS turn_position,
            t.initiated_by,
            m.id AS message_id,
            m.position AS message_position,
            m.author,
            m.speaker,
            m.speaker_name,
            m.text
        FROM turns t
        LEFT JOIN turn_variants v
            ON v.id = t.selected_variant_id AND v.turn_id = t.id
        LEFT JOIN messages m ON m.variant_id = v.id
        WHERE t.chat_id = $1
        ORDER BY t.position ASC, m.position ASC
        """,
        chat_id,
    )

    latest_user_turn = next(
        (row for row in reversed(rows) if row["initiated_by"] == "user"),
        None,
    )
    if latest_user_turn is None:
        raise ValueError("Chat has no saved user turn to build a prompt from")

    latest_turn_id = latest_user_turn["turn_id"]
    system_content = "\n".join(
        (
            BASE_SYSTEM_PROMPT.strip(),
            f"Appearance:\n{_member_section(members, 'appearance')}",
            f"Personality:\n{_member_section(members, 'personality')}",
            f"Scenario:\n{chat['scenario'] or 'Not provided'}",
            "Chat History:",
        )
    )
    prompt = [{"role": "system", "content": system_content}]
    latest_user_messages: list[str] = []

    for row in rows:
        if row["message_id"] is None:
            continue
        content = _message_content(dict(row))
        if row["turn_id"] == latest_turn_id:
            latest_user_messages.append(content)
        else:
            prompt.append(
                {
                    "role": "user" if row["author"] == "user" else "assistant",
                    "content": content,
                }
            )

    if not latest_user_messages:
        raise ValueError("Latest user turn has no messages in its selected variant")

    prompt.append(
        {
            "role": "user",
            "content": "Latest User Message:\n" + "\n".join(latest_user_messages),
        }
    )
    print("Prompt built for chat_id", chat_id, ":", prompt)
    return prompt