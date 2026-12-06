# Roleplay web (first draft)

Next.js 15 (App Router) + TypeScript + Tailwind 4. Talks only to the FastAPI backend (`docs/openapi.yaml`);
Supabase JS is used for sign-in only.

## Run

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL + anon key; API URL defaults to localhost:8000
npm run dev                  # http://localhost:3000
npm run typecheck
```

The backend must allow CORS from `http://localhost:3000` for the `Authorization`, `Content-Type`
and `Idempotency-Key` headers, and `GET /me` must create the profile row on first call.

## Structure (feature-based, same idea as your Flutter layout)

```
src/
  app/            routes only (thin), root layout, providers, AppShell (the one place that wires everything)
  core/           api client, auth, theme tokens, ui kit, utils. Never imports from features/.
  features/<name>/
    domain/       types and pure helpers
    data/         repository: the only code that calls the API
    presentation/ hooks (react-query) + components
```

Features: `auth`, `profile` (profile, settings, mature switch), `characters` (browse, detail, editor, mine),
`personas`, `chats` (continue row, list, start chat), `assets` (image upload).

## Themes

`src/app/globals.css` defines the tokens (`--canvas`, `--surface`, `--accent`, ...) per `[data-theme]`.
Add a theme: add a block there and an entry in `src/core/theme/themes.ts`.

## Mature mode

`features/profile/presentation/useMatureMode.ts` is the single source of truth (age confirmed AND adult mode on).
Browse sends `rating=general` when off and also filters client-side, so the switch hides cards instantly.

## Mock mode (no backend needed)

Set `USE_MOCK=true` in `.env.local` (or run `npm run mock -- on`; `off` switches back; `status` shows it), then **restart `npm run dev`**.

- All fake data lives in `src/mock/` (`seed.ts` = characters, tags, personas, chats; `handler.ts` = fake endpoints).
- The switch is in one place per path: `api()` and `serverGet()` in `src/core/api/`, plus `assetsRepository`.
- State is in memory and resets on page refresh. Login shows "Continue as demo user".
- Mature toggle works: confirm age first, then toggle.
- On Windows, edit `.env.local` by hand or run the script from Git Bash.
