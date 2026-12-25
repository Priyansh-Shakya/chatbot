
--. assets table is used for storing image urls and maping them to their character cast member or card banner image urls.

CREATE TYPE asset_kind as ENUM ('avatar' , 'cover', 'persona'); --. COVER = banner image for character card , avatar = single character pfp image , persona=user persona image.

CREATE TYPE asset_status as ENUM ('pending' ,'approved' , 'rejected');

CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    kind asset_kind NOT NULL,
    status asset_status NOT NULL DEFAULT 'pending',
    storage_key TEXT NOT NULL UNIQUE,
    mime_type TEXT NOT NULL ,
    size_bytes INT NOT NULL CHECK(size_bytes>0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()

);

CREATE INDEX IF NOT EXISTS idx_asset_owner ON assets(owner_id);

