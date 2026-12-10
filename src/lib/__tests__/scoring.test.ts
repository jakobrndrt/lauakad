import { describe, expect, it } from "vitest";
import { getPlays, getSessions, buildSessionWrap } from "@/lib/wrap";
import { getSeason, sujefaBy } from "@/lib/season";
import { getGameStats } from "@/lib/gameStats";
import { makeGame } from "./helpers";

const NAMES = ["A", "B", "C", "D"];

describe("getPlays", () => {
  it("ranks players by score and lets ties share a place", () => {
    const g = makeGame("catan", NAMES, [[4, 3, 3, 1]], ["2026-03-01T18:00:00Z"]);
    const [play] = getPlays([g]);
    expect(play.ranks).toEqual({ A: 1, B: 2, C: 2, D: 4 });
    expect(play.winners).toEqual(["A"]);
  });

  it("gives joint winners when the top score is shared", () => {
    const [play] = getPlays([makeGame("g", NAMES, [[4, 4, 1, 0]], ["2026-03-01T18:00:00Z"])]);
    expect(play.winners).toEqual(["A", "B"]);
  });

  it("skips bulk-loaded and undated rounds, and sorts by time", () => {
    const g = makeGame("g", NAMES, [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]], ["2025-01-01T10:00:00Z", "2026-03-02T18:00:00Z", "2026-03-01T18:00:00Z"]);
    const plays = getPlays([g]);
    expect(plays.map((p) => p.winners[0])).toEqual(["C", "B"]);
  });

  it("flags small and uncounted games", () => {
    const [p] = getPlays([makeGame("g", NAMES, [[1, 0, 0, 0]], ["2026-03-01T18:00:00Z"], { isSmallGame: true, countedInTotal: false })]);
    expect(p.small).toBe(true);
    expect(p.counted).toBe(false);
  });
});

describe("getSessions", () => {
  it("groups plays less than 6 hours apart and splits on bigger gaps", () => {
    const g = makeGame("g", NAMES, [[4, 3, 2, 1], [1, 4, 3, 2], [2, 1, 4, 3]], ["2026-03-01T17:00:00Z", "2026-03-01T21:00:00Z", "2026-03-02T17:00:00Z"]);
    const sessions = getSessions(getPlays([g]));
    expect(sessions.map((s) => s.plays.length)).toEqual([2, 1]);
  });
});

describe("getSeason", () => {
  const dates = ["2025-01-01T10:00:00Z", "2026-03-01T17:00:00Z", "2026-03-01T20:00:00Z", "2026-03-08T17:00:00Z"];
  const g = makeGame("g", NAMES, [[4, 3, 2, 1], [1, 2, 3, 4], [2, 2, 2, 2], [4, 3, 2, 1]], dates);

  it("puts undated/bulk-loaded rounds in the baseline and builds evenings with running totals", () => {
    const { baseline, evenings } = getSeason([g], null, NAMES);
    expect(baseline).toEqual({ A: 4, B: 3, C: 2, D: 1 });
    expect(evenings).toHaveLength(2);
    expect(evenings[0].points).toEqual({ A: 3, B: 4, C: 5, D: 6 });
    expect(evenings[1].totals).toEqual({ A: 11, B: 10, C: 9, D: 8 });
  });

  it("limits to one season", () => {
    const { baseline, evenings } = getSeason([g], 2026, NAMES);
    expect(baseline).toEqual({ A: 0, B: 0, C: 0, D: 0 });
    expect(evenings[1].totals.A).toBe(7);
  });

  it("ignores games that are not counted in the total", () => {
    const { evenings } = getSeason([{ ...g, countedInTotal: false }], null, NAMES);
    expect(evenings).toHaveLength(0);
  });

  it("counts a round after midnight towards the previous evening", () => {
    const late = makeGame("g", NAMES, [[1, 0, 0, 0]], ["2026-03-02T00:30:00Z"]); // 02:30 Tallinn
    const early = makeGame("g2", NAMES, [[0, 1, 0, 0]], ["2026-03-01T18:00:00Z"]);
    expect(getSeason([late, early], null, NAMES).evenings).toHaveLength(1);
  });
});

describe("sujefaBy", () => {
  const results = [
    { player_name: "A", created_at: "2025-01-01T10:00:00Z" },
    { player_name: "A", created_at: "2026-03-01T18:00:00Z" },
    { player_name: "B", created_at: "2026-03-08T18:00:00Z" },
    { player_name: "Ghost", created_at: "2026-03-08T18:00:00Z" },
  ];
  it("counts all wins of known players", () => {
    expect(sujefaBy(results, null, NAMES)).toEqual({ A: 2, B: 1, C: 0, D: 0 });
  });
  it("filters by season and by evening", () => {
    expect(sujefaBy(results, 2026, NAMES)).toEqual({ A: 1, B: 1, C: 0, D: 0 });
    expect(sujefaBy(results, 2026, NAMES, new Date(2026, 2, 1))).toEqual({ A: 1, B: 0, C: 0, D: 0 });
  });
  it("null `until` means only the start of the season", () => {
    expect(sujefaBy(results, null, NAMES, null)).toEqual({ A: 1, B: 0, C: 0, D: 0 });
  });
});

describe("getGameStats", () => {
  it("counts rounds and sorts points", () => {
    const g = makeGame("g", NAMES, [[1, 3, 2, 0]], ["2026-03-01T18:00:00Z"]);
    const s = getGameStats(g);
    expect(s.rounds).toBe(1);
    expect(s.points.map((p) => p.name)).toEqual(["B", "C", "A", "D"]);
  });
  it("says Pole veel for a game never played", () => {
    expect(getGameStats(makeGame("g", NAMES, [], [])).lastLabel).toBe("Pole veel");
  });
  it("says Ammu for bulk-loaded rounds", () => {
    expect(getGameStats(makeGame("g", NAMES, [[1, 0, 0, 0]], ["2025-01-01T10:00:00Z"])).lastLabel).toBe("Ammu");
  });
});

describe("buildSessionWrap", () => {
  const extra = { timers: [], sujefa: [] };
  const games = [
    makeGame("Catan", NAMES, [[4, 3, 2, 1], [4, 2, 3, 1], [3, 4, 2, 1]], ["2026-03-01T17:00:00Z", "2026-03-01T18:00:00Z", "2026-03-01T19:00:00Z"]),
  ];
  const plays = getPlays(games);
  const [session] = getSessions(plays);

  it("opens with the intro and ends with the outro and the shareable card", () => {
    const kinds = buildSessionWrap(session, NAMES, plays, extra).map((s) => s.kind);
    expect(kinds[0]).toBe("intro");
    expect(kinds.slice(-2)).toEqual(["outro", "card"]);
  });

  it("crowns the player with most wins", () => {
    const slides = buildSessionWrap(session, NAMES, plays, extra);
    const champ = slides.find((s) => s.kind === "champion");
    expect(champ).toMatchObject({ winners: ["A"], wins: 2, plays: 3 });
  });

  it("titles the intro with the evening's date", () => {
    const intro = buildSessionWrap(session, NAMES, plays, extra)[0];
    expect(intro).toMatchObject({ kind: "intro", title: "1. märts", plays: 3 });
  });

  it("returns nothing for an empty session", () => {
    expect(buildSessionWrap({ start: new Date(), end: new Date(), plays: [] }, NAMES, [], extra)).toEqual([]);
  });
});
