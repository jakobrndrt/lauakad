import type { Game } from "@/data/gamesData";

// Rounds that were entered but not yet confirmed by the database.
// Kept on this device, so a closed app or a dead connection at the table loses nothing.
const KEY = "lauakad.v1.pendingScores";

export interface PendingRound {
  /** also the `created_at` of every row saved for this round, which is how a re-send finds out it already went through */
  createdAt: string;
  gameId: string;
  scores: Record<string, number>;
}

export function readPending(): PendingRound[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingRound[]) : [];
  } catch {
    return [];
  }
}

function write(list: PendingRound[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // storage full or blocked: the round stays on screen and is sent from memory
  }
}

export function enqueuePending(gameId: string, scores: Record<string, number>): PendingRound {
  const round = { createdAt: new Date().toISOString(), gameId, scores };
  write([...readPending(), round]);
  return round;
}

export function dropPending(createdAt: string) {
  write(readPending().filter((r) => r.createdAt !== createdAt));
}

/** The games as they will look once the waiting rounds are saved. */
export function withPending(games: Game[], pending: PendingRound[] = readPending()): Game[] {
  if (!pending.length) return games;
  return games.map((game) => {
    const waiting = pending.filter((r) => r.gameId === game.id);
    if (!waiting.length) return game;
    return {
      ...game,
      players: game.players.map((p) => {
        let next = Math.max(-1, ...(p.originalRoundIndices ?? [])) + 1;
        const scores = [...p.scores];
        const dates = [...(p.scoreDates ?? [])];
        const indices = [...(p.originalRoundIndices ?? [])];
        for (const round of waiting) {
          scores.push(round.scores[p.name] || 0);
          dates.push(round.createdAt);
          indices.push(next++);
        }
        return { ...p, scores, total: scores.reduce((s, v) => s + v, 0), scoreDates: dates, originalRoundIndices: indices };
      }),
    };
  });
}
