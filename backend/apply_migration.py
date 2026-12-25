import asyncio
import asyncpg

async def run_migration():
    conn = await asyncpg.connect('postgresql://postgres:postgres@127.0.0.1:54322/postgres')
    await conn.execute('''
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

    CREATE TABLE IF NOT EXISTS characters (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        creator_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        name VARCHAR(80) NOT NULL,
        tagline VARCHAR(200),
        scenario TEXT,
        greeting TEXT,
        example_dialogue TEXT,
        image_asset_id UUID,
        content_rating content_rating NOT NULL DEFAULT 'general',
        visibility visibility NOT NULL DEFAULT 'public',
        status character_status NOT NULL DEFAULT 'active',
        chat_count INT DEFAULT 0,
        favorite_count INT DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS character_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        name VARCHAR(60) NOT NULL,
        avatar_asset_id UUID,
        age INT NOT NULL,
        appearance TEXT,
        personality TEXT,
        behavior TEXT,
        sort_order INT DEFAULT 0,
        present_at_start BOOLEAN DEFAULT true
    );

    CREATE TABLE IF NOT EXISTS character_favorites (
        user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        PRIMARY KEY (user_id, character_id)
    );
    ''')
    print('Characters migration applied successfully!')
    await conn.close()

asyncio.run(run_migration())
