import { subHours } from "date-fns";
import type { Game } from "@/data/gamesData";
import { toDayKey } from "@/lib/sessionDate";

// Rounds dated up to this day were bulk-loaded, so their real date is unknown.
export const BULK_LOAD_END = new Date(2025, 9, 13);

export type Points = Record<string, number>;

export interface Evening {
  date: Date;
  /** points scored that evening */
  points: Points;
  /** season totals after that evening */
  totals: Points;
}

/**
 * The season evening by evening, from the games that count towards the total.
 * Rounds without a real date make up the `baseline` everyone starts from.
 */
export const getSeason = (games: Game[], season: number | null, names: string[]) => {
  const zero = (): Points => Object.fromEntries(names.map((n) => [n, 0]));
  const baseline = zero();
  const byDay = new Map<string, Points>();

  for (const game of games.filter((g) => g.countedInTotal)) {
    for (const player of game.players) {
      player.scores.forEach((score, i) => {
        const raw = player.scoreDates?.[i];
        const date = raw ? new Date(raw) : null;
        if (season !== null && date?.getFullYear() !== season) return;
        if (!date || date < BULK_LOAD_END) {
          baseline[player.name] += score;
          return;
        }
        const key = toDayKey(subHours(date, 6));
        if (!byDay.has(key)) byDay.set(key, zero());
        byDay.get(key)![player.name] += score;
      });
    }
  }

  let totals = baseline;
  const evenings: Evening[] = [...byDay.keys()].sort().map((key) => {
    const points = byDay.get(key)!;
    totals = Object.fromEntries(names.map((n) => [n, totals[n] + points[n]]));
    const [y, m, d] = key.split("-").map(Number);
    return { date: new Date(y, m - 1, d), points, totals };
  });

  return { baseline, evenings };
};

/** Sujefa wins each player had by the end of an evening; `null` for the start of the season, nothing for all so far. */
export const sujefaBy = (
  results: { player_name: string; created_at: string }[],
  season: number | null,
  names: string[],
  until?: Date | null,
): Points => {
  const wins: Points = Object.fromEntries(names.map((n) => [n, 0]));
  for (const { player_name, created_at } of results) {
    const date = new Date(created_at);
    if (!(player_name in wins) || (season !== null && date.getFullYear() !== season)) continue;
    const counted = until === undefined || (until ? toDayKey(subHours(date, 6)) <= toDayKey(until) : date < BULK_LOAD_END);
    if (counted) wins[player_name] += 1;
  }
  return wins;
};
