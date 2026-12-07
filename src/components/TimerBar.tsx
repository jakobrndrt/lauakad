import { Link } from "react-router-dom";
import { useGames } from "@/contexts/GamesContext";
import { useTimer } from "@/contexts/TimerContext";
import { formatDuration } from "@/lib/formatDuration";
import { getGameIcon } from "@/lib/gameIcons";
import { getSleeve } from "@/lib/sleeves";

/** The hidden timer: the game and its time, one tap from the full screen. */
const TimerBar = () => {
  const { games } = useGames();
  const { session, elapsed } = useTimer();
  const game = games.find((g) => g.id === session?.gameId);
  if (!session || session.phase === "sujefa" || !game) return null;

  const { fill, ink } = getSleeve(game.id, games);
  const icon = getGameIcon(game.name, game.iconUrl);
  const state = session.phase === "finished" ? "tulemus ootab" : session.phase === "paused" ? "paus" : game.name;

  return (
    <div className="safe-area-bottom pointer-events-none fixed bottom-0 left-0 z-[9997] pb-5 pl-3.5">
      <Link
        to="/timer"
        aria-label="Käimasolev mäng"
        className="pointer-events-auto flex h-16 w-[min(220px,calc(100vw-176px))] items-center gap-2.5 rounded-full px-3.5 shadow-[0_10px_26px_-8px_rgba(60,35,15,0.5)] transition-transform active:scale-95"
        style={{ background: fill, color: ink }}
      >
        {icon && <img src={icon} alt="" className="h-9 w-9 shrink-0 object-contain" />}
        <span className="min-w-0 flex-1">
          <span className="block font-score text-title-xl leading-none tabular-nums">{formatDuration(elapsed)}</span>
          <span className="block truncate text-caption font-semibold">{state}</span>
        </span>
      </Link>
    </div>
  );
};

export default TimerBar;
