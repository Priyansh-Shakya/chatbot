

--. Chats Table which creates a Chat Thread.

CREATE TYPE response_length AS ENUM ('short', 'long' ,'adaptive');

CREATE TABLE IF NOT EXISTS chats(
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE SET NULL,
    persona_id UUID  REFERENCES personas(id) ON DELETE SET NULL,
    --! not included title field
    --! not included mode: content rating as its a character thing not a chat toggle.
    pinned BOOLEAN DEFAULT FALSE,
    archived BOOLEAN DEFAULT FALSE,
    last_message_at TIMESTAMPTZ,
    last_message_preview VARCHAR(200),
    message_count INTEGER NOT NULL DEFAULT 0,
    response_length response_length DEFAULT 'adaptive',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat ON chats(user_id , last_message_at DESC);

