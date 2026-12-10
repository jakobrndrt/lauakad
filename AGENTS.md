# Guide for AI assistants

This file is for an AI assistant (Claude, ChatGPT, Gemini, Cursor, etc.) whose user shared this repository and
wants to use or change it. Read `README.md` too. Follow this file when you act.

## What this project is
Lauakad: a board game score tracker for a small group (built for 4 players). A static React site on GitHub Pages
talking to a Supabase database. Many groups, each with its own data (row-level security by `group_id`). Owners sign up with email; friends join with a room code and viewers with a read-only invite link, both through anonymous sign-in. The old shared login (`lauakad@shared.local`, PIN) still works at `/?pin` for the first group.
No server code of its own. UI text is Estonian.

## If the user wants to set it up
Guide them step by step through "Set it up" in `README.md`, one step at a time, and confirm each worked before the next.
Ask first for: their GitHub name, and the four player names. Then:
1. Give them the exact SQL for their players (`insert into public.players (name) values (...)`). Escape apostrophes by doubling them.
2. Tell them to choose their own 6-digit PIN and type it only into Supabase.
3. If they renamed the repository, change `base` in `vite.config.ts` and the paths in `public/manifest.webmanifest`.
4. After the first deploy, ask them to open the site and tell you what they see. Common problems:
   - Deploy fails with "Add VITE_SUPABASE_URL...": the two Actions **variables** are missing or misspelled.
   - Blank page or 404 for assets: the repository name does not match `base`.
   - PIN rejected: the user is missing in Authentication, or was not added to `public.app_members`.
   - Logged in but no data or errors: the migrations were not all run, or run out of order.

## Never do
- Never ask the user to paste their PIN, a Supabase secret or service role key, or any API key into the chat. Only the publishable key and the project URL are safe to share, and they are public anyway.
- Never commit secrets, a `.env` file, or database exports. The repository is public.
- If they later add an LLM feature, keep the provider key in Supabase Edge Function secrets, never in a `VITE_` variable (those are published in the site). Such a function must reject callers who are not signed in.
- Sign-ups and anonymous sign-ins are on in Supabase on purpose (see "Groups" in `README.md`). Anonymous accounts can only join a group; `create_group` rejects them.
- Do not put real player names in code or commits.

## Layout
- `src/pages/`: `Games.tsx` (game shelf), `Standings.tsx` (season totals and race), `GameTimer.tsx`.
- `src/contexts/GamesContext.tsx`: loads and saves all data from Supabase, with realtime updates.
- `src/components/`: UI pieces. `WrapStory.tsx` and `WrapCards.tsx` are the game night and year wrap; `SpinPicture.tsx` the turning game picture.
- `src/lib/wrap.ts`: turns scores into game nights ("a new game within 6 hours of the last is the same night") and into the wrap slides.
- `src/lib/playerColors.ts`: the player colour presets. `src/lib/gameIcons.ts`: game pictures.
- `supabase/migrations/`: the whole database schema, no data. Add new changes as new dated files; do not edit old ones.
- `art/`: Blender recipes that render the game pictures into `public/art/`.
- `.github/workflows/deploy.yml` builds and publishes on every push to `main`. `keepalive.yml` pings Supabase daily.

## Data model (Supabase tables)
`players`, `games` (`counted_in_total`, `is_small_game`), `game_scores` (one row per player per play: `score`, `round_number`, `created_at`),
`play_sessions`, `sujefa_results`, `game_timers`, `app_settings` (all carry `group_id`, defaulting to the caller's group), `groups` (name, room code, invite token), `group_members` (one row per account: owner, editor or viewer). Guests are `players` rows with `is_guest`: they have `game_scores` but never count in standings. Each account is in one group. `app_members` is legacy.

Scores are placement points: a small game gives 1 to the winner and 0 to the rest, a big game gives 4-3-2-1.
So only who finished where is meaningful, not the size of a gap between scores.

## Making changes
- Stack: React 18, Vite, TypeScript, Tailwind, shadcn/ui, `motion/react`. Check with `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` (needs the two `VITE_SUPABASE_*` values, any dummy values work for a build).
- Pushing to `main` deploys the live site. Show the user what you changed and get their OK before pushing.
- The app is used on a phone. Keep screens simple and tap targets large.
- To add a game, the user adds it in the app. A turning 3D picture is optional: see "Game pictures" in `README.md`.
