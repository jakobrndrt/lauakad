import { useEffect, useMemo, useState } from "react";
import { useGames } from "@/contexts/GamesContext";
import { players } from "@/data/gamesData";
import type { Game } from "@/data/gamesData";
import { supabase } from "@/integrations/supabase/client";
import type { Timing } from "@/lib/wrap";
import { buildPlayerSessionWrap, buildPlayerYearWrap, buildSessionWrap, buildYearWrap, getPlays, getSessions } from "@/lib/wrap";

/** The latest game night's story and the year's story, for everyone or for one player. */
export const useWrapData = (games: Game[], who: string | null) => {
  const { sujefaResults } = useGames();
  const [timings, setTimings] = useState<{ gameId: string; start: Date; seconds: number }[]>([]);

  // the timers say how long each game took; the wrap works without them while they load
  useEffect(() => {
    supabase
      .from("game_timers")
      .select("started_at, duration_seconds, game_id")
      .not("duration_seconds", "is", null)
      .then(({ data }) =>
        setTimings(
          (data ?? [])
            .filter((t) => t.game_id && t.duration_seconds && t.duration_seconds >= 120 && t.duration_seconds <= 8 * 3600)
            .map((t) => ({ gameId: t.game_id as string, start: new Date(t.started_at), seconds: t.duration_seconds as number })),
        ),
      );
  }, []);

  return useMemo(() => {
    const plays = getPlays(games);
    const nameOf = new Map(games.map((g) => [g.id, g.name]));
    const extra = {
      timers: timings.flatMap((t): Timing[] => (nameOf.has(t.gameId) ? [{ game: nameOf.get(t.gameId)!, start: t.start, seconds: t.seconds }] : [])),
      sujefa: sujefaResults.map((r) => ({ name: r.player_name, time: new Date(r.created_at) })),
    };
    const sessions = getSessions(plays);
    const latest = sessions[sessions.length - 1];
    if (!latest) return null;
    const year = latest.end.getFullYear();
    const yearPlays = plays.filter((p) => p.time.getFullYear() === year);
    const yearSessions = sessions.filter((s) => s.end.getFullYear() === year);
    return {
      latest,
      year,
      night: who ? buildPlayerSessionWrap(latest, players, yearPlays, who, extra) : buildSessionWrap(latest, players, yearPlays, extra),
      yearSlides: who ? buildPlayerYearWrap(yearPlays, yearSessions, players, year, who, extra) : buildYearWrap(yearPlays, yearSessions, players, year, extra),
    };
  }, [games, who, timings, sujefaResults]);
};
