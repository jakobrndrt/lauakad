import { Trophy, Gamepad2, Hand, ArrowLeft, Timer, Pause, Play, Flag, Check, Plus } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useGames } from "@/contexts/GamesContext";
import { useTimer } from "@/contexts/TimerContext";
import { players } from "@/data/gamesData";
import { getPlayerTextColor, getPlayerGradientStyle } from "@/lib/playerColors";
import { holdKeyboard } from "@/lib/keyboard";
import { firePlayerConfetti } from "@/lib/confetti";
import { motion } from "motion/react";

const noiseOverlayStyle = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.2' numOctaves='5' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
  backgroundSize: "200px 200px",
};

const TabBar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { addSujefaWin, games } = useGames();
  const timer = useTimer();
  const [sujefaOpen, setSujefaOpen] = useState(false);

  const isOnTimerPage = location.pathname === "/timer";
  const showAddGameButton = !isOnTimerPage && (location.pathname === "/games" || location.pathname === "/");

  const handleSujefaWin = (playerName: string) => {
    addSujefaWin(playerName);
    setSujefaOpen(false);
    firePlayerConfetti(playerName);
  };

  const tabs = [
    { path: "/", icon: Trophy, label: "Tulemused" },
    { path: "/games", icon: Gamepad2, label: "Mängud" },
  ];

  return (
    <div className="fixed bottom-0 right-0 pb-4 pr-3 pointer-events-none safe-area-bottom z-[9999]">
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.5, type: "spring", stiffness: 160, damping: 18 }}
        className="ios-blur border border-border/50 rounded-full shadow-lg pointer-events-auto flex items-center gap-0.5 p-1.5"
      >
        {/* Back button when on timer page (hidden in finished phase) */}
        {isOnTimerPage && timer.phase !== "finished" && (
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
        {isOnTimerPage && (timer.phase === "running" || timer.phase === "paused") && (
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
        {isOnTimerPage && timer.phase === "finished" && (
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

        {showAddGameButton && (
          <button
            onClick={() => {
              holdKeyboard();
              navigate("/games?new=1");
            }}
            className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press"
            aria-label="Lisa mäng"
          >
            <Plus className="w-5 h-5 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" strokeWidth={2.5} />
          </button>
        )}

        {!isOnTimerPage && tabs.map((tab) => {
          const isActive = location.pathname === tab.path;
          const Icon = tab.icon;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press"
            >
              {isActive && !sujefaOpen && (
                <motion.div
                  layoutId="tab-indicator"
                  className="absolute inset-0 rounded-full bg-primary/10"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <Icon
                className={`w-5 h-5 transition-colors relative z-10 ${
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground group-hover:text-primary group-active:text-primary"
                }`}
              />
            </Link>
          );
        })}

        {/* Timer button — shown only when a session is currently running */}
        {!isOnTimerPage && timer.isTimerRunning && (
          <Link
            to="/timer"
            className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press"
          >
            <div className="relative">
              <Timer className="w-5 h-5 relative z-10 transition-colors text-muted-foreground group-hover:text-primary group-active:text-primary" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-destructive rounded-full z-20 animate-pulse" />
            </div>
          </Link>
        )}
        {!isOnTimerPage && (
          <Popover open={sujefaOpen} onOpenChange={setSujefaOpen}>
            <PopoverTrigger asChild>
              <button className="relative flex items-center justify-center p-2.5 transition-all rounded-full hover:bg-primary/10 active:bg-primary/10 group min-w-[44px] min-h-[44px] btn-press">
                {sujefaOpen && (
                  <motion.div
                    layoutId="tab-indicator"
                    className="absolute inset-0 rounded-full bg-primary/10"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                <Hand className={`w-5 h-5 relative z-10 transition-colors ${sujefaOpen ? "text-primary" : "text-muted-foreground group-hover:text-primary group-active:text-primary"}`} />
              </button>
            </PopoverTrigger>
            <PopoverContent side="top" className="w-[260px] p-3 mb-2 z-[10000]" onOpenAutoFocus={(e) => e.preventDefault()}>
              <p className="text-xs font-semibold text-muted-foreground px-1 pb-2">Kes võitis sujefa?</p>
              <div className="grid grid-cols-2 gap-2">
                {players.map((playerName, i) => (
                  <motion.button
                    key={playerName}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.08, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    whileTap={{ scale: 0.93 }}
                    className="relative rounded-xl overflow-hidden h-20 flex items-center justify-center btn-press"
                    style={getPlayerGradientStyle(playerName)}
                    onClick={() => handleSujefaWin(playerName)}
                  >
                    <div className="absolute inset-0 pointer-events-none opacity-[0.55] mix-blend-multiply" style={noiseOverlayStyle} />
                    <span className={`font-heading font-semibold text-base relative z-10 ${getPlayerTextColor(playerName)}`}>
                      {playerName}
                    </span>
                  </motion.button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </motion.div>
    </div>
  );
};

export default TabBar;
