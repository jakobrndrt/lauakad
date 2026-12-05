import { readCache, writeCache } from "@/lib/cache";

/**
 * The game being played. Only timestamps are stored, so the time stays right
 * however long the phone was locked or the app was closed.
 */
export interface TimerSession {
  gameId: string;
  phase: "sujefa" | "running" | "paused" | "finished";
  /** when the clock starts; a few seconds ahead during the countdown */
  startedAt: number;
  /** set while the clock stands still */
  pausedAt: number | null;
  pausedMs: number;
  starter: string | null;
  /** row in `game_timers` */
  timerId: string | null;
  scores: Record<string, number>;
}

export const readSession = () => readCache<TimerSession>("timer");

// a game that has not started yet is not worth coming back to
export const writeSession = (session: TimerSession | null) =>
  writeCache("timer", session && session.phase !== "sujefa" ? session : null);

export const elapsedSeconds = (s: TimerSession, now: number) =>
  Math.max(0, Math.floor(((s.pausedAt ?? now) - s.startedAt - s.pausedMs) / 1000));
