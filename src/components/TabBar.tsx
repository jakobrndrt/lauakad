import { ArrowLeft, Timer, Pause, Play, Flag, Check } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import NavButton from "@/components/NavButton";
import SetupButton from "@/components/SetupButton";
import { useGames } from "@/contexts/GamesContext";
import { useTimer } from "@/contexts/TimerContext";
import { firePlayerConfetti } from "@/lib/confetti";
import { motion } from "motion/react";

const TabBar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { games } = useGames();
  const timer = useTimer();

  const isOnTimerPage = location.pathname === "/timer";

  if (!isOnTimerPage) {
    return (
      <>
        <SetupButton />
        <NavButton />
        {/* a running game stays one tap away, above the navigation */}
        {timer.isTimerRunning && (
          <Link
            to="/timer"
            aria-label="Käimasolev mäng"
            className="ios-blur safe-area-bottom fixed bottom-[96px] right-[22px] z-[9997] flex h-[52px] w-[52px] items-center justify-center rounded-full border border-border/50 shadow-lg"
          >
            <Timer className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" />
          </Link>
        )}
      </>
    );
  }

  return (
    <div className="fixed bottom-0 right-0 pb-4 pr-3 pointer-events-none safe-area-bottom z-[9999]">
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        className="ios-blur border border-border/50 rounded-full shadow-lg pointer-events-auto flex items-center gap-0.5 p-1.5"
      >
        {/* Back button when on timer page (hidden in finished phase) */}
        {timer.phase !== "finished" && (
          <button
            onClick={() => {
              timer.resetTimer();
              navigate(-1);
            }}
            className="relative flex items-center justify-center p-2 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group btn-press"
            aria-label="Tagasi"
          >
            <ArrowLeft className="w-5 h-5 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" />
          </button>
        )}

        {/* Timer controls — show inline when a session is running/paused */}
        {(timer.phase === "running" || timer.phase === "paused") && (
          <>
            {timer.phase === "running" ? (
              <button
                onClick={timer.handlePause}
                className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press"
                aria-label="Paus"
              >
                <Pause className="w-5 h-5 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" />
              </button>
            ) : (
              <button
                onClick={timer.handleResume}
                className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press"
                aria-label="Jätka"
              >
                <Play className="w-5 h-5 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" />
              </button>
            )}
            <button
              onClick={timer.handleFinish}
              className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press"
              aria-label="Lõpeta"
            >
              <Flag className="w-5 h-5 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" />
            </button>
          </>
        )}

        {/* Save button — shown after the session has been finished and scores can be confirmed */}
        {timer.phase === "finished" && (
          <button
            onClick={() => {
              const savedGameId = timer.selectedGameId;
              const savedGame = savedGameId ? games.find((g) => g.id === savedGameId) : null;
              // Determine winner (highest score number = lowest rank? In this app: 1 is best)
              // Scoring: lower number = better placement (1st, 2nd, ...). So winner is score === 1.
              const scores = timer.scores;
              const winner = Object.entries(scores).find(([, s]) => s === 1)?.[0];
              timer.handleSaveScores();
              if (winner) firePlayerConfetti(winner);
              if (savedGame) {
                navigate(`/games?game=${encodeURIComponent(savedGame.name)}`);
              } else {
                navigate("/games");
              }
            }}
            className="relative flex items-center justify-center gap-1.5 px-3 py-3 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-h-[44px] btn-press"
            aria-label="Salvesta"
          >
            <Check className="w-5 h-5 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" strokeWidth={2.5} />
            <span className="font-heading text-sm font-semibold transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary">Salvesta</span>
          </button>
        )}

      </motion.div>
    </div>
  );
};

export default TabBar;
