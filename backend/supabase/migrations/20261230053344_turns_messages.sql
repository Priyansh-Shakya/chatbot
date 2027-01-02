


CREATE TYPE turn_initiator AS ENUM ('user', 'ai', 'system');
CREATE TYPE msg_author     AS ENUM ('user', 'ai');
CREATE TYPE speaker_type   AS ENUM ('persona', 'member', 'narrator', 'npc');
CREATE TYPE msg_visibility AS ENUM ('public', 'whisper', 'hidden');

--. one exchange step in the chat (user's turn, or the AI's reply)
CREATE TABLE turns (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id      UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    position     INT  NOT NULL,
    initiated_by turn_initiator NOT NULL,
    selected_variant_id UUID,            -- which swipe is showing
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (chat_id, position)
);

--. each swipe of a turn
CREATE TABLE turn_variants (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    turn_id    UUID NOT NULL REFERENCES turns(id) ON DELETE CASCADE,
    idx        INT  NOT NULL,            -- 1, 2, 3 ...
    model      TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (turn_id, idx)
);

--. the actual lines
CREATE TABLE messages (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id  UUID NOT NULL REFERENCES turn_variants(id) ON DELETE CASCADE,
    position    INT  NOT NULL,           -- order inside the variant
    author      msg_author NOT NULL,
    speaker     speaker_type NOT NULL,
    member_id   UUID REFERENCES character_members(id) ON DELETE SET NULL,
    speaker_name TEXT,                   -- for narrator / npc, or a name snapshot
    text        TEXT NOT NULL,
    visibility  msg_visibility NOT NULL DEFAULT 'public',
    audience    TEXT[],                  -- who can see a whisper
    edited      BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (variant_id, position)
);
CREATE INDEX ON turns (chat_id, position DESC);


ALTER TABLE turns
  ADD CONSTRAINT fk_turn_selected_variant
  FOREIGN KEY (selected_variant_id) REFERENCES turn_variants(id) ON DELETE SET NULL;