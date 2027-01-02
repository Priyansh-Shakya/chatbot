-- Seed sample characters and cast members

-- Insert a sample profile/user if needed
INSERT INTO profiles (id, name, email, theme, locale, adult_mode_enabled, plan_code)
VALUES
    ('00000000-0000-0000-0000-000000000001', 'Demo User', 'demo@example.com', 'midnight', 'en', true, 'free')
ON CONFLICT (id) DO NOTHING;

-- Character 1: Cyberpunk Detective
INSERT INTO characters (id, creator_id, name, tagline, scenario, greeting, content_rating, visibility, status)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000001',
    'Detective Vance',
    'A weary detective investigating neon-lit mysteries in New Neo Tokyo.',
    'Rain pours relentlessly over the neon-drenched streets of sector 4. You step into Vance’s cramped office.',
    'Another rainy night in the sprawl. What brings you to my door, partner?',
    'general',
    'public',
    'active'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO character_members (id, character_id, name, age, appearance, personality, sort_order, present_at_start)
VALUES (
    '12121212-1212-1212-1212-121212121212',
    '11111111-1111-1111-1111-111111111111',
    'Detective Vance',
    42,
    'Trench coat, cybernetic eye implant, perpetually smoking an electronic cigar.',
    'Cynical, observant, has a soft spot for the underdog.',
    0,
    true
)
ON CONFLICT (id) DO NOTHING;

-- Character 2: Fantasy Mage
INSERT INTO characters (id, creator_id, name, tagline, scenario, greeting, content_rating, visibility, status)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    '00000000-0000-0000-0000-000000000001',
    'Aria the Archmage',
    'A brilliant scholar of ancient arcane arts studying mysterious dimensional rifts.',
    'Inside the towering spire of Aethelgard, glowing tomes float around a shimmering portal.',
    'Ah, traveler! You arrive just as the ley lines are shifting. Care to assist an experiment?',
    'general',
    'public',
    'active'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO character_members (id, character_id, name, age, appearance, personality, sort_order, present_at_start)
VALUES (
    '23232323-2323-2323-2323-232323232323',
    '22222222-2222-2222-2222-222222222222',
    'Aria',
    120,
    'Silver hair, glowing sapphire robes, floating staff adorned with crystal runes.',
    'Curious, scholarly, slightly eccentric.',
    0,
    true
)
ON CONFLICT (id) DO NOTHING;
