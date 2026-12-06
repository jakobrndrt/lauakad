# Lauakad

Board game score tracker. React + Vite, hosted on GitHub Pages, data in Supabase.

## Setup
1. **Database:** run `supabase/migrations/` (Supabase GitHub integration, or paste into the SQL Editor).
2. **Login:** Supabase > Authentication > add user `lauakad@shared.local`, password = 6-digit PIN, auto-confirm. Turn off new sign-ups.
3. **Access:** add that user to `public.app_members`:
   `insert into public.app_members select id from auth.users where email = 'lauakad@shared.local';`
4. **Hosting:** GitHub > Settings > Pages > Source: GitHub Actions. Add repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.

## Local development
Copy `.env.example` to `.env`, fill it in, then `npm install && npm run dev`.

## Game pictures
Rendered from the recipes in `art/games.py` into `public/art/<name>/` (25 angles each, so the picture can turn).
New game: add a recipe, run `python art/render.py <name>` (needs `pip install bpy pillow`), then add the game's
name to `ART_SLUGS` in `src/lib/gameIcons.ts`. A game without a recipe shows its stored icon, if it has one.

## Rules for this repo
It is public. Never commit the PIN, secret or service role keys, API keys or data exports.

GitHub may disable the scheduled keep-alive after 60 days without repository activity; re-enable it under Actions.
