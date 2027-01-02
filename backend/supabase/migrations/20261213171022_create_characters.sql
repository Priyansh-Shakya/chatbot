DO $$ BEGIN
    CREATE TYPE content_rating AS ENUM ('general', 'mature');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE visibility AS ENUM ('private', 'unlisted', 'public');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE character_status AS ENUM ('draft', 'pending_review', 'active', 'removed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

--. Character Card.
CREATE TABLE IF NOT EXISTS characters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name VARCHAR(80) NOT NULL,
    tagline VARCHAR(200),
    scenario TEXT,
    greeting TEXT NOT NULL,
    example_dialogue TEXT,
    image_asset_id UUID,
    content_rating content_rating NOT NULL DEFAULT 'general',
    visibility visibility NOT NULL DEFAULT 'public',
    status character_status NOT NULL DEFAULT 'active',
    chat_count INT DEFAULT 0,
    favorite_count INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    CONSTRAINT characters_greeting_not_blank CHECK (length(btrim(greeting)) > 0)
);

--. Character Cast members which share same character by id.
CREATE TABLE IF NOT EXISTS character_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL,
    avatar_asset_id UUID,
    age INT NOT NULL,
    appearance TEXT,
    personality TEXT,
    sort_order INT DEFAULT 0,
    present_at_start BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS character_favorites (
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, character_id)
);

CREATE INDEX IF NOT EXISTS idx_characters_creator ON characters(creator_id);
CREATE INDEX IF NOT EXISTS idx_character_members_char ON character_members(character_id);
CREATE INDEX IF NOT EXISTS idx_character_favorites_user ON character_favorites(user_id);
