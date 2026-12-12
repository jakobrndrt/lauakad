# Lauakad

A score tracker for board game nights. Four friends, one shared link, no accounts to manage.
Open it on your phone, start a game, enter the points afterwards, and the app keeps the season standings.

It is a normal website that you host yourself for free, and it works well as an iPhone home-screen app.
The screen text is in Estonian; see [Translating](#translating) if you want another language.

## What it does

- **Games shelf:** each board game is a card with its own 3D picture that turns when you open it. Add your own games in the app.
- **Scores per game:** enter each play of a game; a win, or a 4-3-2-1 placement, goes into the season total. Small games can be left out of the total.
- **Standings:** season totals, a night-by-night race chart, and past seasons.
- **Timer:** start it when a game begins, lock the phone, and it still has the right time when the game ends.
- **Game night and year wrap:** after a night, a tap-through story of who won, how the points moved and what the standings were before and after. There is also a yearly one. Every slide can be saved as a picture for the group chat.
- **Groups:** anyone can start a group (email and password). Friends join with a 6-character room code; a read-only link lets others watch. Visitors can play a round as guests.

## What you need

- A free [GitHub](https://github.com) account (hosts the site on GitHub Pages).
- A free [Supabase](https://supabase.com) project (stores the data).
- About 20 minutes. You do not need to install anything unless you want to change the code.

## Set it up

1. **Copy the project.** Click **Fork** on GitHub. Keep the repository name `lauakad`, or see [Using another name](#using-another-name).
2. **Create the database.** In Supabase, open **SQL Editor** and run the files in `supabase/migrations/` in order (oldest first).
3. **Add your players.** In the SQL Editor, one row per player (the app is built for four):
   `insert into public.players (name) values ('Ann'), ('Ben'), ('Cleo'), ('Dan');`
4. **Create the shared login.** Supabase > Authentication > Users > add user `lauakad@shared.local`, with your 6-digit PIN as the password, auto-confirm on. This account is the old login for your first group (it is kept working as `/?pin`).
5. **Let that login in.** In the SQL Editor:
   `insert into public.app_members select id from auth.users where email = 'lauakad@shared.local';`
6. **Connect the site to the database.** In Supabase, Project Settings > API, copy the Project URL and the publishable (anon) key. In your GitHub fork, Settings > Secrets and variables > Actions > **Variables**, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with those two values.
7. **Turn on hosting.** GitHub fork > Settings > Pages > Source: **GitHub Actions**. Then Actions > "Deploy to GitHub Pages" > **Run workflow**.
8. **Open it** at `https://www.lauakad.ee/` (or `https://<your-github-name>.github.io/lauakad/` before you add a custom domain) and enter the PIN. On iPhone: Share > Add to Home Screen.

To change the PIN later, edit the user's password in Supabase > Authentication > Users.

### Groups (Supabase settings)
After running every file in `supabase/migrations/` in order, set these in Supabase > Authentication > Sign In / Providers:
- **Email**: allow new sign-ups. For a quick start turn **Confirm email** off (the built-in mail sender allows only a few mails an hour); with it on, new owners must click a link first.
- **Anonymous sign-ins**: turn **on**. Friends who join with a room code, and viewers with the invite link, get a session without an email. They can only join a group, never start one.

The migration turns your existing data into the first group. To become its owner: sign up once in the app, then in the SQL editor run `select public.claim_first_group('your@email');`. It prints the room code.

Links: `/?loo=1` starts a new group, `/?kood=ABC123` joins with a code, `/?kutse=<token>` opens the read-only view.

## Run it on your own computer (optional)

Needs [Node.js](https://nodejs.org) 22.

```
cp .env.example .env     # fill in the two Supabase values
npm install
npm run dev
```

## Screen overview (for design iterations)
`npm run screens` takes a phone-size picture of every screen (landing, sign-up, first run, standings, stories, games, group and viewer views, error states) and writes one page: `.screens/overview.html`. It runs the app against a pretend database with four made-up players, so it never touches real data and needs no Supabase keys. The first time, run `npx playwright install chromium`. Add `-- --no-build` to reuse the last build, or `-- --only=group,states` for some flows. To add a screen, add a few lines to `scripts/screens/scenarios.mjs`. The "Screens" GitHub Action does the same on every pull request and keeps the page as a download.

## Using another name

The site is served from the root of `www.lauakad.ee` (`CNAME` file in `landing/public/`), with the app under `/app/`. If you use another domain or a `github.io/<repo>/` address, change `base` in `vite.config.ts` and `vite.landing.config.ts`, and `id`, `start_url`, `scope` in `public/manifest.webmanifest`.

## Translating

The text is written directly in the components under `src/`. Ask an AI assistant to translate the Estonian strings, or search the code for them.

## Game pictures

Rendered from the recipes in `art/games.py` into `public/art/<name>/` (25 angles each, so the picture can turn).
New game: add a recipe, run `python art/render.py <name>` (needs `pip install bpy pillow`), then add the game's
name to `ART_SLUGS` in `src/lib/gameIcons.ts`. A game without a recipe shows its stored icon, if it has one.

## Keeping your data private

This repository is public, so never commit the PIN, secret or service role keys, API keys or data exports.
The publishable key is meant to be public; the database only answers to the signed-in shared login.

A scheduled job pings Supabase daily so the free project does not pause. GitHub may disable it after 60 days
without repository activity; re-enable it under Actions.

## Using an AI assistant

Paste this repository's link into your AI tool and ask it to help you set it up, change it, or add features.
[`AGENTS.md`](AGENTS.md) is written for it: how the project is laid out, how to set it up with you, and what to avoid.

## Ask Claude about your scores (optional MCP connector)

`supabase/functions/lauakad-mcp/` is a small read-only [MCP](https://modelcontextprotocol.io) server. Add it to Claude as a custom
connector and ask things like "who leads this season?" or "how did last night go?". Tools: `get_standings`, `list_game_nights`,
`get_game_night`, `list_games`, `get_game_history`, `get_player_stats`. It cannot change any data.

It is protected by its own private key (not the PIN). Set it up with the [Supabase CLI](https://supabase.com/docs/guides/cli):

1. Make a key: `openssl rand -hex 24`. Keep it private.
2. `supabase secrets set LAUAKAD_MCP_KEY=<the key> --project-ref <your-project-ref>`
3. `supabase functions deploy lauakad-mcp --project-ref <your-project-ref> --no-verify-jwt`
4. In Claude: Settings > Connectors > Add custom connector, URL
   `https://<your-project-ref>.supabase.co/functions/v1/lauakad-mcp?key=<the key>`

Anyone with that URL can read your scores, so treat it like a password. To revoke it, set a new key (step 2).

## Analytics

Lauakad counts a few events in its own database (`public.events`): no cookies, no IP address, no names, so no consent banner is needed.
The app reports `app_open` and `game_logged` (with the game night and, once groups exist, the group id). Only the project owner can read them.
In the Supabase SQL editor run `select * from analytics_second_night;` (groups that logged a second night within 14 days of their first, by week)
or `select * from analytics_landing_funnel;`. Code: `src/lib/analytics.ts`.

### Visits and signups on your phone

`lauakad-mcp` also has `get_activity` (landing visits, "Loo oma grupp" clicks, app opens, groups created or joined, games logged). For push notifications
the function `lauakad-digest` sends a daily summary (workflow `.github/workflows/digest.yml`, 20:00 Tallinn) and an instant "new group" ping through
[ntfy](https://ntfy.sh). Setup: `supabase secrets set NTFY_TOPIC=<a long secret name>`, `supabase functions deploy lauakad-digest --no-verify-jwt`,
subscribe to that topic in the ntfy app, add the GitHub secret `LAUAKAD_MCP_KEY`, and run `supabase/migrations/20261213000000_activity_digest.sql` (fill in the two placeholders first).
