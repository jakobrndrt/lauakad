import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ActiveTimer {
  id: string;
  startedAt: Date;
  gameId: string | null;
}

export function useGameTimer() {
  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load any active (unfinished) timer on mount
  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("game_timers")
        .select("*")
        .is("ended_at", null)
        .order("started_at", { ascending: false })
        .limit(1);

      if (data && data.length > 0) {
        const t = data[0];
        setActiveTimer({
          id: t.id,
          startedAt: new Date(t.started_at),
          gameId: t.game_id,
        });
      }
    };
    load();
  }, []);

  // Tick every second while timer is active
  useEffect(() => {
    if (activeTimer) {
      const tick = () => {
        setElapsed(Math.floor((Date.now() - activeTimer.startedAt.getTime()) / 1000));
      };
      tick();
      intervalRef.current = setInterval(tick, 1000);
      return () => {
        if (intervalRef.current) clearInterval(intervalRef.current);
      };
    } else {
      setElapsed(0);
    }
  }, [activeTimer]);

  const startTimer = useCallback(async (gameId?: string) => {
    const { data, error } = await supabase
      .from("game_timers")
      .insert({ game_id: gameId || null })
      .select()
      .single();

    if (data && !error) {
      setActiveTimer({
        id: data.id,
        startedAt: new Date(data.started_at),
        gameId: data.game_id,
      });
    }
  }, []);

  const stopTimer = useCallback(async (gameId?: string | null) => {
    if (!activeTimer) return;

    const endedAt = new Date();
    const durationSeconds = Math.floor((endedAt.getTime() - activeTimer.startedAt.getTime()) / 1000);

    await supabase
      .from("game_timers")
      .update({
        ended_at: endedAt.toISOString(),
        duration_seconds: durationSeconds,
        game_id: gameId !== undefined ? gameId : activeTimer.gameId,
      })
      .eq("id", activeTimer.id);

    setActiveTimer(null);
  }, [activeTimer]);

  const cancelTimer = useCallback(async () => {
    if (!activeTimer) return;
    await supabase.from("game_timers").delete().eq("id", activeTimer.id);
    setActiveTimer(null);
  }, [activeTimer]);

  return { activeTimer, elapsed, startTimer, stopTimer, cancelTimer };
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
