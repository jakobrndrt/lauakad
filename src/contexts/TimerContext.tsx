import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { players } from "@/data/gamesData";
import { supabase } from "@/integrations/supabase/client";
import { useGames } from "@/contexts/GamesContext";
import { firePlayerConfetti } from "@/lib/confetti";
import { elapsedSeconds, readSession, writeSession, type TimerSession } from "@/lib/timerSession";

const COUNTDOWN_MS = 3000;

interface TimerContextType {
  session: TimerSession | null;
  /** seconds played, pauses left out */
  elapsed: number;
  /** 3, 2, 1 before the clock starts, then 0 */
  countdown: number;
  /** picks the game; the clock starts with `begin` */
  start: (gameId: string) => void;
  /** starts the countdown; `starter` won sujefa, `null` when it was skipped */
  begin: (starter: string | null) => void;
  pause: () => void;
  resume: () => void;
  finish: () => void;
  /** back from the results to the (paused) game */
  unfinish: () => void;
  setScores: (scores: Record<string, number>) => void;
  reset: () => void;
}

const TimerContext = createContext<TimerContextType | undefined>(undefined);

export const TimerProvider = ({ children }: { children: ReactNode }) => {
  const { addSujefaWin } = useGames();
  const [session, setSession] = useState<TimerSession | null>(readSession);
  const [now, setNow] = useState(Date.now);

  useEffect(() => writeSession(session), [session]);

  // the clock is only redrawn here; the time itself comes from the timestamps
  const ticking = session?.phase === "running";
  useEffect(() => {
    if (!ticking) return;
    const tick = () => setNow(Date.now());
    tick();
    const interval = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ticking]);

  const start = useCallback((gameId: string) => {
    setSession({ gameId, phase: "sujefa", startedAt: 0, pausedAt: null, pausedMs: 0, starter: null, timerId: null, scores: {} });
  }, []);

  const begin = useCallback(
    (starter: string | null) => {
      if (session?.phase !== "sujefa") return;
      if (starter) {
        addSujefaWin(starter);
        firePlayerConfetti(starter);
      }
      const startedAt = Date.now() + COUNTDOWN_MS;
      setNow(Date.now());
      setSession({ ...session, phase: "running", starter, startedAt });
      void supabase
        .from("game_timers")
        .insert({ game_id: session.gameId })
        .select()
        .single()
        .then(({ data }) => {
          if (data) setSession((s) => (s?.startedAt === startedAt ? { ...s, timerId: data.id } : s));
        });
    },
    [session, addSujefaWin],
  );

  const pause = useCallback(() => {
    setSession((s) => (s?.phase === "running" ? { ...s, phase: "paused", pausedAt: Date.now() } : s));
  }, []);

  const resume = useCallback(() => {
    const at = Date.now();
    setNow(at);
    setSession((s) =>
      s?.phase === "paused" ? { ...s, phase: "running", pausedAt: null, pausedMs: s.pausedMs + at - (s.pausedAt ?? at) } : s,
    );
  }, []);

  const finish = useCallback(() => {
    if (!session || (session.phase !== "running" && session.phase !== "paused")) return;
    const next: TimerSession = { ...session, phase: "finished", pausedAt: session.pausedAt ?? Date.now() };
    setSession(next);
    if (!next.timerId) return;
    const seconds = elapsedSeconds(next, Date.now());
    // not waited for: the results can be entered while this is still on its way
    void supabase
      .from("game_timers")
      .update({
        ended_at: new Date(next.pausedAt!).toISOString(),
        duration_seconds: seconds,
        game_id: next.gameId,
        player_times: Object.fromEntries(players.map((name) => [name, name === next.starter ? seconds : 0])),
      })
      .eq("id", next.timerId)
      .then(({ error }) => error && console.error("Error saving game time:", error));
  }, [session]);

  const unfinish = useCallback(() => {
    setSession((s) => (s?.phase === "finished" ? { ...s, phase: "paused" } : s));
  }, []);

  const setScores = useCallback((scores: Record<string, number>) => {
    setSession((s) => (s ? { ...s, scores } : s));
  }, []);

  const reset = useCallback(() => setSession(null), []);

  const elapsed = session ? elapsedSeconds(session, now) : 0;
  const countdown = session?.phase === "running" ? Math.max(0, Math.ceil((session.startedAt - now) / 1000)) : 0;

  return (
    <TimerContext.Provider value={{ session, elapsed, countdown, start, begin, pause, resume, finish, unfinish, setScores, reset }}>
      {children}
    </TimerContext.Provider>
  );
};

export const useTimer = () => {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error("useTimer must be used within TimerProvider");
  return ctx;
};
