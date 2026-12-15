-- ENUMS

CREATE TYPE theme_type as ENUM(
    'midnight',
    'ember',
    'crimson',
    'daylight'
);



--? Profiles Table
CREATE TABLE IF NOT EXISTS profiles(

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(30),
    email TEXT UNIQUE NOT NULL,
    theme theme_type,
    locale VARCHAR(3) NOT NULL DEFAULT 'en',
    adult_mode_enabled BOOLEAN,
    age_confirmed_at DATE ,
    plan_code VARCHAR(4),
    created_at DATE DEFAULT NOW()
);

--* Creating a trigger which creates profiles row when auth gets an account. With default values.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (
    id,
    name,
    email,
    theme,
    locale,
    adult_mode_enabled,
    plan_code
  )
  values (
    new.id,
    left(split_part(coalesce(new.email, 'User'), '@', 1), 60),
    new.email,
    'midnight'::public.theme_type,
    'en',
    false,
    'free'
  )
  on conflict (id) do update set
    email = EXCLUDED.email;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
