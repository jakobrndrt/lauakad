// Every screen of the overview, grouped by flow. A scenario is one visit to the app: where it starts
// (signed out, no group yet, a viewer, ...), and what to do. `shot(id, title, note)` takes a picture.
// To add a screen, add a line to a scenario (or a new scenario); `npm run screens` does the rest.
import { makeGroup, gameRows, playerRows, scoreRows, playDayRows } from "./mock.mjs";

const full = () => ({ group: makeGroup(), players: playerRows, games: gameRows, scores: scoreRows(), days: playDayRows() });
const tap = (page, name) => page.getByRole("button", { name, exact: false }).first().click();
const settle = (page, ms = 900) => page.waitForTimeout(ms);
const fill = (page, label, value) => page.getByLabel(label).fill(value);

/** Taps through a story, one picture per slide, until it closes (or `max` slides). */
async function story(page, shot, prefix, title, max = 14) {
  for (let i = 1; i <= max; i++) {
    await settle(page, 2000);
    if (i > 1 && !(await page.getByRole("button", { name: "Sulge" }).count())) break; // the story has closed
    await shot(`${prefix}-${i}`, `${title} ${i}`);
    const next = page.getByRole("button", { name: "Järgmine" });
    if (!(await next.count())) break;
    await next.click();
  }
}

export const FLOWS = [
  { id: "landing", title: "Landing page", blurb: "lauakad.ee, what a visitor sees before the app." },
  { id: "launch", title: "Opening the app", blurb: "The splash on the first open of the day." },
  { id: "join", title: "Join or sign in", blurb: "Signed out: create a group, join with a room code, open an invite link." },
  { id: "setup", title: "First run (owner)", blurb: "Group name, players, first result. Three steps, shown after sign-up." },
  { id: "standings", title: "Standings", blurb: "The home page: totals, the race, game-night and year stories, player cards." },
  { id: "games", title: "Games and results", blurb: "The shelf, one game, entering a result, adding, spinning, finding a shop, the timer." },
  { id: "group", title: "Group and roles", blurb: "Group settings, and what an editor or a viewer sees instead." },
  { id: "states", title: "Loading and errors", blurb: "What shows when something is slow or broken." },
];

export const SCENARIOS = [
  {
    flow: "landing", landing: true,
    run: async (page, shot) => {
      await settle(page, 2500);
      await shot("landing-1", "Top of the page", "First screen on a phone");
      for (let i = 2; i <= 6; i++) {
        await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.9));
        await settle(page, 1200);
        await shot(`landing-${i}`, `Scrolled down (${i})`);
      }
    },
  },
  {
    flow: "launch", signedIn: true, state: full, splash: true,
    run: async (page, shot) => {
      await page.waitForTimeout(300);
      await shot("splash-1", "Splash begins", "Full version, once a day");
      await page.waitForTimeout(700);
      await shot("splash-2", "Splash, a moment later");
      await page.waitForTimeout(800);
      await shot("splash-3", "Splash landing");
      await page.waitForTimeout(900);
      await shot("splash-4", "Into the app");
    },
  },
  {
    flow: "join", url: "/app/", state: () => ({ ...full(), group: null }),
    run: async (page, shot) => {
      await settle(page);
      await shot("join-start", "Welcome", "Three ways in");
      await tap(page, "Liitu koodiga");
      await settle(page, 400);
      await shot("join-code", "Join with a room code");
      await fill(page, "Grupi kood", "ABC123");
      await shot("join-code-filled", "Code entered");
      await page.getByRole("button", { name: "Tagasi" }).click();
      await tap(page, "Mul on konto");
      await settle(page, 400);
      await shot("join-signin", "Sign in");
    },
  },
  {
    flow: "join", url: "/app/?loo=1", state: () => ({ ...full(), group: null }),
    run: async (page, shot) => {
      await settle(page);
      await fill(page, "E-post", "sina@example.com");
      await fill(page, "Parool", "parool123");
      await shot("join-signup", "Create account", "Link: ?loo=1 opens straight here");
    },
  },
  {
    flow: "join", url: "/app/?kood=ABC123", state: () => ({ ...full(), group: null, rpcError: { join_with_code: "unknown_code" } }),
    run: async (page, shot) => {
      await settle(page, 1200);
      await shot("join-badcode", "Wrong room code", "Link: ?kood=ABC123, shown as the error case");
    },
  },
  {
    flow: "join", url: "/app/?kutse=demo-invite-token", state: () => ({ ...full(), group: null, stallRpc: true }),
    run: async (page, shot) => {
      await settle(page, 900);
      await shot("join-invite", "Opening an invite link", "Link: ?kutse=… (viewer, read-only)");
    },
  },
  {
    flow: "setup", signedIn: true, state: () => ({ ...full(), group: null, groupAfter: makeGroup("owner", "Reede õhtu"), players: [], games: [], scores: [], days: [] }),
    run: async (page, shot) => {
      await settle(page);
      await shot("setup-1", "Step 1: name the group");
      await fill(page, "Grupi nimi", "Reede õhtu");
      await tap(page, "Jätka");
      await settle(page, 700);
      await shot("setup-2", "Step 2: who plays", "Two to four players");
      await fill(page, "Mängija 1", "Mari");
      await fill(page, "Mängija 2", "Karl");
      await tap(page, "Lisa mängija");
      await page.getByLabel("Mängija 3", { exact: true }).fill("Liis");
      await shot("setup-2b", "Step 2, filled in");
    },
  },
  {
    flow: "setup", signedIn: true, state: () => ({ ...full(), games: [], scores: [], days: [] }),
    run: async (page, shot) => {
      await settle(page);
      await shot("setup-3", "Step 3: a first result", "Pick a game you have played");
      await page.locator("button.tap-row").first().click();
      await settle(page, 700);
      await shot("setup-3b", "Step 3: who came where");
    },
  },
  {
    flow: "standings", signedIn: true, state: full,
    run: async (page, shot) => {
      await settle(page, 1800);
      await shot("standings", "Üldseis", "Totals, with the gap to the leader");
      await tap(page, "Mari, ");
      await settle(page, 1200);
      await shot("player", "A player card");
      await page.keyboard.press("Escape");
      await settle(page, 600);
    },
  },
  {
    flow: "standings", signedIn: true, state: full,
    run: async (page, shot) => {
      await settle(page, 1500);
      await tap(page, "Viimane õhtu");
      await story(page, shot, "night", "Game night story");
    },
  },
  {
    flow: "standings", signedIn: true, state: full,
    run: async (page, shot) => {
      await settle(page, 1500);
      await tap(page, "Aasta 2026");
      await story(page, shot, "year", "Year story", 16);
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games",
    run: async (page, shot) => {
      await settle(page, 1800);
      await shot("games", "Games shelf", "Swipe or tap the bar to move between pages");
      await page.getByRole("button", { name: "Ava menüü" }).click();
      await settle(page, 900);
      await shot("games-menu", "Bar opened: add, spin, sort and season");
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games?game=Catan",
    run: async (page, shot) => {
      await settle(page, 1800);
      await shot("game-detail", "One game", "All rounds, who won each");
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games?game=Catan",
    run: async (page, shot) => {
      await settle(page, 1800);
      await page.getByRole("button", { name: /Muuda:/ }).first().click();
      await settle(page, 900);
      await shot("result-edit", "Editing a result");
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games?new=1",
    run: async (page, shot) => {
      await settle(page, 2500);
      await shot("add-game", "Add a game");
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games?spin=1",
    run: async (page, shot) => {
      await settle(page, 2800);
      await shot("spin", "Spin for a game");
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games?shop=1",
    run: async (page, shot) => {
      await settle(page, 1500);
      await shot("shop", "Find a game to buy", "Shelf of titles, links to shops");
    },
  },
  {
    flow: "games", signedIn: true, state: full, path: "/app/games?game=Catan",
    run: async (page, shot) => {
      await settle(page, 1800);
      await tap(page, "Alusta mängu");
      await settle(page, 2500);
      await shot("timer", "Game timer", "Starts from a game; stays one tap away while it runs");
    },
  },
  {
    flow: "group", signedIn: true, state: full,
    run: async (page, shot) => {
      await settle(page, 1500);
      await tap(page, "Grupp ");
      await settle(page, 1000);
      await shot("group-owner", "Group settings (owner)", "Room code, invite link, rename, leave");
    },
  },
  {
    flow: "group", signedIn: true,
    state: () => ({ ...full(), groups: [{ id: makeGroup().id, name: "Reede õhtu", role: "owner" }, { id: "g2", name: "Pühapäeva pere", role: "editor" }, { id: "g3", name: "Töökaaslased", role: "viewer" }] }),
    run: async (page, shot) => {
      await settle(page, 1500);
      await tap(page, "Grupp ");
      await settle(page, 1000);
      await shot("group-switcher", "Your groups", "Switch between groups, add a new one or join with a code");
    },
  },
  {
    flow: "group", signedIn: true, state: () => ({ ...full(), group: makeGroup("editor") }),
    run: async (page, shot) => {
      await settle(page, 1500);
      await tap(page, "Grupp ");
      await settle(page, 1000);
      await shot("group-editor", "Group settings (editor)", "Joined with a room code");
    },
  },
  {
    flow: "group", signedIn: true, state: () => ({ ...full(), group: makeGroup("viewer") }),
    run: async (page, shot) => {
      await settle(page, 1800);
      await shot("viewer-standings", "Standings (viewer)", "No add button; joined by invite link");
      await tap(page, "Grupp ");
      await settle(page, 1000);
      await shot("group-viewer", "Group settings (viewer)");
    },
  },
  {
    flow: "group", signedIn: true, state: () => ({ ...full(), group: makeGroup("viewer") }), path: "/app/games?game=Catan",
    run: async (page, shot) => {
      await settle(page, 1800);
      await shot("viewer-game", "One game (viewer)", "Looking only, no editing");
    },
  },
  {
    flow: "states", signedIn: true, state: () => ({ ...full(), stallRpc: true }),
    run: async (page, shot) => {
      await settle(page, 700);
      await shot("loading", "Loading");
    },
  },
  {
    flow: "states", signedIn: true, state: () => ({ ...full(), failRest: true }),
    run: async (page, shot) => {
      await settle(page, 2500);
      await shot("conn-error", "No connection");
    },
  },
  {
    flow: "states", signedIn: true, state: () => ({ ...full(), group: makeGroup("editor"), players: [] }),
    run: async (page, shot) => {
      await settle(page, 1500);
      await shot("waiting", "Group not ready yet", "A friend who joined before the owner added players");
    },
  },
];
