ALTER TABLE characters
    ALTER COLUMN greeting SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'characters_greeting_not_blank'
          AND conrelid = 'characters'::regclass
    ) THEN
        ALTER TABLE characters
            ADD CONSTRAINT characters_greeting_not_blank
            CHECK (length(btrim(greeting)) > 0);
    END IF;
END;
$$;
