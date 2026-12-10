import type { Game } from "@/data/gamesData";

/** A game where every round is [score per player], dated by `dates`. */
export const makeGame = (
  id: string,
  names: string[],
  rounds: number[][],
  dates: string[],
  opts: Partial<Game> = {},
): Game => ({
  id,
  name: id,
  countedInTotal: true,
  ...opts,
  players: names.map((name, pi) => {
    const scores = rounds.map((r) => r[pi]);
    return { name, scores, total: scores.reduce((a, b) => a + b, 0), scoreDates: dates, originalRoundIndices: rounds.map((_, i) => i) };
  }),
});
