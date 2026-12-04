import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Hand, BookOpen, Lightbulb, Calculator } from "lucide-react";
import { useGames } from "@/contexts/GamesContext";
import { useTimer } from "@/contexts/TimerContext";
import { players } from "@/data/gamesData";
import { cn } from "@/lib/utils";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { getGameIcon } from "@/lib/gameIcons";
import { formatDuration } from "@/hooks/useGameTimer";
import { Button } from "@/components/ui/button";

import { motion, AnimatePresence } from "motion/react";

const noiseOverlayStyle = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.2' numOctaves='5' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.4'/%3E%3C/svg%3E")`,
  backgroundSize: "200px 200px",
};

const StyledPlayerButton = ({
  name, onClick, delay = 0,
}: { name: string; onClick: () => void; delay?: number }) => (
  <motion.button
    initial={{ opacity: 0, scale: 0.8, y: 14 }}
    animate={{ opacity: 1, scale: 1, y: 0 }}
    transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    whileTap={{ scale: 0.93 }}
    className="relative rounded-xl overflow-hidden h-20 flex items-center justify-center btn-press"
    style={getPlayerGradientStyle(name)}
    onClick={onClick}
  >
    <div className="absolute inset-0 pointer-events-none opacity-[0.55] mix-blend-multiply" style={noiseOverlayStyle} />
    <span className={`font-heading font-semibold text-base relative z-10 ${getPlayerTextColor(name)}`}>{getDisplayName(name)}</span>
  </motion.button>
);

const GameTimerPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { games } = useGames();
  const timer = useTimer();

  const preselectedGameId = searchParams.get("game");

  // Initialize session if arriving with a game param and timer is idle
  useEffect(() => {
    if (preselectedGameId && timer.phase === "idle") {
      timer.startNewSession(preselectedGameId);
    }
  }, [preselectedGameId]);

  // Keep screen awake while a game is actively running so the phone doesn't auto-lock
  useEffect(() => {
    if (timer.phase !== "running") return;
    let lock: any = null;
    const nav: any = navigator;
    const acquire = () => {
      if (nav.wakeLock?.request) {
        nav.wakeLock.request("screen").then((l: any) => { lock = l; }).catch(() => {});
      }
    };
    acquire();
    const onVisible = () => {
      if (document.visibilityState === "visible") acquire();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      if (lock?.release) lock.release().catch(() => {});
    };
  }, [timer.phase]);

  const selectedGame = games.find((g) => g.id === timer.selectedGameId);

  const handleSaveAndNavigate = () => {
    timer.handleSaveScores();
    navigate("/games");
  };

  const isSmallGame = !!selectedGame?.isSmallGame;
  const scoreOptions = isSmallGame ? [0, 1] : [1, 2, 3, 4];

  const handleFinishedScoreClick = (name: string, score: number) => {
    // Apply selection (toggle) then auto-fill the remaining scores
    const isToggleOff = timer.scores[name] === score;
    timer.handleScoreSelect(name, score);

    // Compute next state synchronously to decide on autofill
    const next: Record<string, number> = { ...timer.scores };
    if (isToggleOff) delete next[name];
    else next[name] = score;

    if (isSmallGame) {
      // Small games: selecting 1 auto-fills others with 0
      if (!isToggleOff && score === 1) {
        for (const p of players) {
          if (p !== name && next[p] === undefined) {
            timer.handleScoreSelect(p, 0);
          }
        }
      }
      return;
    }

    // Standard 4-player ranked games: auto-fill the last missing rank
    if (players.length !== 4) return;
    const allValues = [1, 2, 3, 4];
    const used = players.map((n) => next[n]).filter((v) => v !== undefined);
    const uniqueUsed = new Set(used);
    if (used.length !== 3 || uniqueUsed.size !== 3) return;
    const missing = allValues.find((v) => !uniqueUsed.has(v));
    const emptyPlayer = players.find((n) => next[n] === undefined);
    if (missing !== undefined && emptyPlayer) {
      timer.handleScoreSelect(emptyPlayer, missing);
    }
  };

  const getFinishedScoreOptionClassName = (selectedScore: number | undefined, optionScore: number) => {
    if (selectedScore === undefined) return "w-12 btn-bounce";
    if (selectedScore === optionScore) return "w-12 btn-bounce";
    return "w-12 btn-bounce text-muted-foreground hover:text-muted-foreground";
  };

  const FinishedPlayerRow = ({ name }: { name: string }) => {
    const selectedScore = timer.scores[name];

    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-4 w-full">
        <span className={cn("font-heading text-base font-semibold truncate", getPlayerTextColor(name))}>{getDisplayName(name)}</span>
        <div className="flex gap-2 flex-shrink-0">
          {scoreOptions.map((score) => (
            <Button
              key={score}
              type="button"
              variant={selectedScore === score ? "default" : "outline"}
              className={getFinishedScoreOptionClassName(selectedScore, score)}
              onClick={() => handleFinishedScoreClick(name, score)}
            >
              {score}
            </Button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col relative animate-fade-in">
      {/* Sticky header matching app style */}
      <div className="sticky top-0 z-20 backdrop-blur-xl bg-background/60">
        <div>
          <div className="max-w-2xl mx-auto px-6 pt-6 pb-4 flex items-end justify-center gap-3 min-h-[100px]">
            {selectedGame ? (
              <div className="flex items-center gap-2 min-w-0 justify-center">
                {(() => {
                  const icon = getGameIcon(selectedGame.name, selectedGame.iconUrl);
                  return icon ? (
                    <img
                      src={icon}
                      alt=""
                      className="w-9 h-9 flex-shrink-0 object-contain"
                      loading="lazy"
                    />
                  ) : null;
                })()}
                <p className="font-heading text-lg font-semibold text-foreground truncate">{selectedGame.name}</p>
              </div>
            ) : (
              <p className="font-heading text-lg text-foreground">Taimer</p>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 bg-card flex flex-col items-center justify-center p-6 pb-32 mx-2 mb-2 rounded-3xl relative z-10">
        <AnimatePresence mode="wait">
          {(timer.phase === "idle" || timer.phase === "select-game") && (
            <motion.div
              key="select-game"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm space-y-3"
            >
              <h1 className="font-heading text-xl font-semibold text-center mb-6">Vali mäng</h1>
              {games.map((game, i) => (
                <motion.button
                  key={game.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1, duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => timer.handleSelectGame(game.id)}
                  className="w-full text-left px-5 py-4 rounded-2xl border border-border bg-background hover:bg-accent/50 transition-colors"
                >
                  <span className="font-heading text-base font-semibold">{game.name}</span>
                </motion.button>
              ))}
            </motion.div>
          )}

          {timer.phase === "select-sujefa" && (
            <motion.div
              key="select-sujefa"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm space-y-6"
            >
              <div className="text-center space-y-3">
                <div className="flex justify-center">
                  <Hand className="w-10 h-10 text-muted-foreground" strokeWidth={2.25} />
                </div>
                <h2 className="font-heading text-3xl font-bold">Kes võitis sujefa?</h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {players.map((name, i) => (
                  <StyledPlayerButton key={name} name={name} onClick={() => timer.handleSujefaWin(name)} delay={i * 0.05} />
                ))}
              </div>
            </motion.div>
          )}


          {timer.phase === "countdown" && (
            <motion.div
              key="countdown"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full max-w-sm"
            >
              <div className="text-center">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={timer.countdownValue}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 2.5, opacity: 0 }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className="font-score text-8xl text-foreground inline-block"
                  >
                    {timer.countdownValue}
                  </motion.span>
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {(timer.phase === "running" || timer.phase === "paused") && (
            <motion.div
              key="running"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full max-w-sm space-y-8"
            >
              <div className="text-center">
                <span className="font-score text-8xl tabular-nums text-foreground">
                  {formatDuration(timer.totalElapsed)}
                </span>
              </div>
              {selectedGame && (
                <div className="flex items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-11 w-11 flex-1"
                    onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Millised on reeglid lauamängus ${selectedGame.name}? Selgita lihtsalt.`)}`, '_blank')}
                    title="Reeglid"
                  >
                    <BookOpen className="w-5 h-5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-11 w-11 flex-1"
                    onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Millised on head strateegiad võitmiseks lauamängus ${selectedGame.name}?`)}`, '_blank')}
                    title="Strateegia"
                  >
                    <Lightbulb className="w-5 h-5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-11 w-11 flex-1"
                    onClick={() => window.open(`https://www.perplexity.ai/search?q=${encodeURIComponent(`Kuidas töötab punktide kogumine lauamängus ${selectedGame.name}?`)}`, '_blank')}
                    title="Punktiarvestus"
                  >
                    <Calculator className="w-5 h-5" />
                  </Button>
                </div>
              )}
            </motion.div>
          )}

          {timer.phase === "finished" && (
            <motion.div
              key="finished"
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-sm space-y-6"
            >
              <div className="text-center">
                <span className="font-score text-6xl tabular-nums text-foreground">
                  {formatDuration(timer.totalElapsed)}
                </span>
              </div>
              <div className="flex flex-col gap-3">
                {players.map((name) => (
                  <FinishedPlayerRow key={name} name={name} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Pause / Resume / Finish / Save controls live in the TabBar */}
    </div>
  );
};

export default GameTimerPage;
