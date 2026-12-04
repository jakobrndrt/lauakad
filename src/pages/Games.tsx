import { useState, useMemo, useEffect, useRef } from "react";
import GameCard from "@/components/GameCard";
import AnimatedNumber from "@/components/AnimatedNumber";
import SeasonFilter from "@/components/SeasonFilter";
import { Accordion } from "@/components/ui/accordion";

import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useGames } from "@/contexts/GamesContext";
import { useToast } from "@/hooks/use-toast";
import { useSearchParams } from "react-router-dom";
import { ListOrdered, Users, CalendarDays, ChevronDown, Dices, Sparkles } from "lucide-react";
import GameSpinner from "@/components/GameSpinner";
import { formatEstonianDate } from "@/lib/estonianDate";

import { motion } from "motion/react";
import { supabase } from "@/integrations/supabase/client";


const Games = () => {
  const {
    games,
    addGame,
    deleteGame,
    toggleCountedInTotal,
    addScoresToGame,
    deleteScoreFromGame,
    updateScoreForRound,
    loading,
    selectedSeason,
  } = useGames();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [gameToDelete, setGameToDelete] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<string>("rounds");
  const [roundsDirection, setRoundsDirection] = useState<"desc" | "asc">("desc");
  const [autoOpenGame, setAutoOpenGame] = useState<string | null>(null);
  const [openGameId, setOpenGameId] = useState<string>("");
  const [unplayedOpen, setUnplayedOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [gameName, setGameName] = useState("");
  const [countedInTotal, setCountedInTotal] = useState(false);
  const [isSmallGame, setIsSmallGame] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);

  useEffect(() => {
    const gameName = searchParams.get("game");
    const wantsNew = searchParams.get("new");
    if (gameName) {
      setAutoOpenGame(gameName);
      const game = games.find((g) => g.name === gameName);
      if (game) setOpenGameId(game.id);
      setSearchParams({});
    }
    if (wantsNew) {
      setNewGameOpen(true);
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const seasonFilteredGames = useMemo(() => {
    if (selectedSeason === null) return games;
    return games.map((game) => {
      // seasonIndices are array positions in the scores array
      const seasonIndices =
        game.players[0]?.scoreDates?.reduce<number[]>((acc, date, i) => {
          if (date && new Date(date).getFullYear() === selectedSeason) acc.push(i);
          return acc;
        }, []) || [];

      // Map array positions back to actual DB round_numbers
      const dbRoundNumbers = seasonIndices.map((i) => game.players[0]?.originalRoundIndices?.[i] ?? i);

      const filteredPlayers = game.players.map((p) => ({
        ...p,
        scores: seasonIndices.map((i) => p.scores[i]),
        scoreDates: seasonIndices.map((i) => p.scoreDates?.[i] || ""),
        total: seasonIndices.reduce((sum, i) => sum + p.scores[i], 0),
        originalRoundIndices: dbRoundNumbers,
      }));
      return { ...game, players: filteredPlayers };
    });
  }, [games, selectedSeason]);

  const getLatestPlayedDate = (g: typeof seasonFilteredGames[number]): string => {
    const dates = g.players[0]?.scoreDates || [];
    let latest = "";
    for (const d of dates) {
      if (d && d > latest) latest = d;
    }
    return latest;
  };

  const sortedGames = useMemo(() => {
    return [...seasonFilteredGames].sort((a, b) => {
      if (sortBy === "rounds") {
        const aRounds = a.players[0]?.scores.length || 0;
        const bRounds = b.players[0]?.scores.length || 0;
        return roundsDirection === "desc" ? bRounds - aRounds : aRounds - bRounds;
      }
      if (sortBy === "winner") {
        const getWinner = (game: typeof a) => {
          if (!game.players || game.players.length === 0) return "";
          const winner = game.players.reduce((prev, current) => (current.total > prev.total ? current : prev));
          return winner.name;
        };
        return getWinner(a).localeCompare(getWinner(b));
      }
      if (sortBy === "date") {
        const aDate = getLatestPlayedDate(a);
        const bDate = getLatestPlayedDate(b);
        return bDate.localeCompare(aDate);
      }
      return 0;
    });
  }, [seasonFilteredGames, sortBy, roundsDirection]);

  const playedGames = useMemo(() => sortedGames.filter((g) => (g.players[0]?.scores.length || 0) > 0), [sortedGames]);
  const unplayedGames = useMemo(
    () =>
      sortedGames.filter((g) => (g.players[0]?.scores.length || 0) === 0).sort((a, b) => a.name.localeCompare(b.name)),
    [sortedGames],
  );

  const handleDeleteClick = (gameId: string) => {
    setGameToDelete(gameId);
    setDeleteDialogOpen(true);
  };
  const handleDeleteConfirm = () => {
    if (gameToDelete) {
      deleteGame(gameToDelete);
      setGameToDelete(null);
    }
    setDeleteDialogOpen(false);
  };
  const handleToggleCountedInTotal = (gameId: string) => {
    toggleCountedInTotal(gameId);
  };
  const handleAddScores = (gameId: string, scores: Record<string, number>) => {
    addScoresToGame(gameId, scores);
  };
  const handleDeleteRound = (gameId: string, roundIndex: number) => {
    deleteScoreFromGame(gameId, roundIndex);
  };
  const handleUpdateRound = (gameId: string, roundIndex: number, scores: Record<string, number>) => {
    updateScoreForRound(gameId, roundIndex, scores);
  };

  const resetNewGameForm = () => {
    setGameName("");
    setCountedInTotal(false);
    setIsSmallGame(false);
  };

  const handleSaveGame = async () => {
    const finalName = gameName.trim();
    if (!finalName) return;
    const created = await addGame(finalName, countedInTotal, isSmallGame);
    resetNewGameForm();
    setNewGameOpen(false);

    // Auto-open the newly created game so the user can immediately see/use it.
    if (created?.id) {
      setAutoOpenGame(created.name);
      setOpenGameId(created.id);
    }
  };

  const totalRoundCount = playedGames.reduce((sum, g) => sum + (g.players[0]?.scores.length || 0), 0);

  return (
    <div className="h-screen flex flex-col relative overflow-hidden">
      {/* Fixed-position toolbar */}
      <div className="flex-shrink-0 z-20">
        <div>
          <div className="max-w-2xl mx-auto px-6 pt-6 pb-4 flex items-end justify-between min-h-[100px]">
            <div className="text-left min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 mb-1">
                Mängitud
              </p>
              <p className="font-heading text-base text-foreground">
                <span className="mr-1.5 inline-block font-bold">
                  <AnimatedNumber value={totalRoundCount} duration={0.8} />
                </span>
                {totalRoundCount === 1 ? "mäng" : "mängu"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {!loading && games.length > 0 && (
                <>
                  <button
                    onClick={() => {
                      if (sortBy === "rounds") {
                        setRoundsDirection((prev) => (prev === "desc" ? "asc" : "desc"));
                      } else {
                        setSortBy("rounds");
                        setRoundsDirection("desc");
                      }
                    }}
                    className={cn(
                      "inline-flex items-center justify-center rounded-full border border-input h-9 w-9 min-w-[36px] min-h-[36px] flex-shrink-0 transition-colors",
                      sortBy === "rounds"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    )}
                    aria-label={
                      sortBy === "rounds" && roundsDirection === "asc"
                        ? "Sort by rounds (least to most)"
                        : "Sort by rounds (most to least)"
                    }
                  >
                    <ListOrdered
                      className={cn(
                        "w-4 h-4 transition-transform",
                        sortBy === "rounds" && roundsDirection === "asc" && "rotate-180",
                      )}
                    />
                  </button>
                  <button
                    onClick={() => setSortBy("winner")}
                    className={cn(
                      "inline-flex items-center justify-center rounded-full border border-input h-9 w-9 min-w-[36px] min-h-[36px] flex-shrink-0 transition-colors",
                      sortBy === "winner"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    )}
                    aria-label="Sort by winner"
                  >
                    <Users className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setSortBy("date")}
                    className={cn(
                      "inline-flex items-center justify-center rounded-full border border-input h-9 w-9 min-w-[36px] min-h-[36px] flex-shrink-0 transition-colors",
                      sortBy === "date"
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                    )}
                    aria-label="Sort by date played"
                  >
                    <CalendarDays className="w-4 h-4" />
                  </button>
                </>
              )}
              <SeasonFilter />
            </div>
          </div>
        </div>
      </div>

      {/* White content area */}
      <div className="bg-card rounded-3xl flex-1 min-h-0 overflow-y-auto pb-20 relative z-10 mx-2 mb-2 shadow-lg">
        <div className="max-w-2xl mx-auto p-4 pt-6 space-y-3">
          {loading ? (
            <div className="p-6 text-center text-muted-foreground animate-pulse">Laadimine...</div>
          ) : seasonFilteredGames.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="p-6 text-center text-muted-foreground"
            >
              Mänge pole veel lisatud
            </motion.div>
          ) : (
            (() => {
              return (
                <motion.div
                  key={`${sortBy}-${roundsDirection}-${selectedSeason ?? "all"}`}
                  initial={{ opacity: 0.92, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-0"
                >
                  <Accordion
                    type="single"
                    collapsible
                    className="space-y-3"
                    value={openGameId}
                    onValueChange={(val) => setOpenGameId(val)}
                  >
                    {playedGames.map((game, index) => {
                      const getGameWinner = (g: typeof game) => {
                        if (!g.players || g.players.length === 0) return "";
                        return [...g.players].sort((a, b) => b.total - a.total)[0]?.name || "";
                      };
                      const prevGame = index > 0 ? playedGames[index - 1] : null;
                      const getRoundCount = (g: typeof game) => g.players[0]?.scores.length || 0;
                      const isNewWinnerGroup =
                        sortBy === "winner" && index > 0 && prevGame && getGameWinner(game) !== getGameWinner(prevGame);
                      const isNewRoundsGroup =
                        sortBy === "rounds" && index > 0 && prevGame && getRoundCount(game) !== getRoundCount(prevGame);
                      const currentDateKey = sortBy === "date" ? getLatestPlayedDate(game).slice(0, 10) : "";
                      const prevDateKey =
                        sortBy === "date" && prevGame ? getLatestPlayedDate(prevGame).slice(0, 10) : "";
                      const isNewDateGroup = sortBy === "date" && (index === 0 || currentDateKey !== prevDateKey);
                      const showDivider = isNewWinnerGroup || isNewRoundsGroup || (sortBy === "date" && index > 0 && isNewDateGroup);
                      const dateLabel =
                        sortBy === "date" && isNewDateGroup && currentDateKey
                          ? formatEstonianDate(new Date(currentDateKey))
                          : sortBy === "date" && isNewDateGroup
                            ? "Kuupäev teadmata"
                            : "";
                      return (
                        <motion.div
                          key={`${game.id}-${sortBy}-${roundsDirection}-${selectedSeason ?? "all"}`}
                          layout="position"
                          initial={{ opacity: 0, y: 36 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            layout: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
                            delay: index * 0.08,
                            duration: 0.75,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                        >
                          {showDivider && (
                            <div className="my-4 border-t border-dashed border-border/60" aria-hidden="true" />
                          )}
                          {sortBy === "date" && isNewDateGroup && (
                            <div className={cn("px-1 pb-2", index > 0 ? "pt-2" : "pt-0")}>
                              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/80 font-medium">
                                {dateLabel}
                              </p>
                            </div>
                          )}
                          <GameCard
                            game={game}
                            autoOpen={game.name === autoOpenGame}
                            isOpen={openGameId === game.id}
                            sortMode={sortBy === "rounds" ? "rounds" : "winner"}
                            maxRoundCount={totalRoundCount}
                            onDelete={() => handleDeleteClick(game.id)}
                            onToggleCountedInTotal={() => handleToggleCountedInTotal(game.id)}
                            onAddScores={(scores) => handleAddScores(game.id, scores)}
                            onDeleteRound={(roundIndex) => handleDeleteRound(game.id, roundIndex)}
                            onUpdateRound={(roundIndex, scores) => handleUpdateRound(game.id, roundIndex, scores)}
                          />
                        </motion.div>
                      );
                    })}
                  </Accordion>

                  {unplayedGames.length > 0 && (
                    <div className="pt-2">
                      <div className="my-4 border-t border-dashed border-border/60" aria-hidden="true" />
                      <button
                        onClick={() => setUnplayedOpen((o) => !o)}
                        className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <span className="font-medium">Mängimata ({unplayedGames.length})</span>
                        <ChevronDown className={cn("w-4 h-4 transition-transform", unplayedOpen && "rotate-180")} />
                      </button>
                      {unplayedOpen && (
                        <Accordion
                          type="single"
                          collapsible
                          className="space-y-3 mt-1.5"
                          value={openGameId}
                          onValueChange={(val) => setOpenGameId(val)}
                        >
                          {unplayedGames.map((game, index) => (
                            <motion.div
                              key={`${game.id}-${sortBy}-${roundsDirection}-${selectedSeason ?? "all"}`}
                              layout="position"
                              initial={{ opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                layout: { duration: 0.32, ease: [0.16, 1, 0.3, 1] },
                                delay: index * 0.03,
                                duration: 0.44,
                                ease: [0.16, 1, 0.3, 1],
                              }}
                            >
                              <GameCard
                                game={game}
                                autoOpen={game.name === autoOpenGame}
                                isOpen={openGameId === game.id}
                                sortMode={sortBy === "rounds" ? "rounds" : "winner"}
                                onDelete={() => handleDeleteClick(game.id)}
                                onToggleCountedInTotal={() => handleToggleCountedInTotal(game.id)}
                                onAddScores={(scores) => handleAddScores(game.id, scores)}
                                onDeleteRound={(roundIndex) => handleDeleteRound(game.id, roundIndex)}
                                onUpdateRound={(roundIndex, scores) => handleUpdateRound(game.id, roundIndex, scores)}
                              />
                            </motion.div>
                          ))}
                        </Accordion>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })()
          )}
        </div>
      </div>

      <Drawer open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Kustuta mäng</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 pb-4">
            <p className="text-sm text-muted-foreground mb-4">
              Kas oled kindel, et soovid mängu kustutada? Siis kustuvad ka tulemused.
            </p>
          </div>
          <DrawerFooter className="flex flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDeleteDialogOpen(false)}>
              Ära kustuta
            </Button>
            <Button variant="destructive" className="flex-1" onClick={handleDeleteConfirm}>
              Kustuta
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <Drawer
        open={newGameOpen}
        onOpenChange={(open) => {
          setNewGameOpen(open);
          if (!open) resetNewGameForm();
        }}
      >
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader className="flex-shrink-0">
            <DrawerTitle>Lisa uus mäng
            </DrawerTitle>
          </DrawerHeader>
          <div className="overflow-y-auto overscroll-contain flex-1 min-h-0">
              <div className="space-y-4 p-4 pb-6">
                <div className="space-y-2">
                  <Input
                    value={gameName}
                    onChange={(e) => setGameName(e.target.value)}
                    placeholder="Mängu nimi"
                    autoFocus
                  />
                </div>
                <div className="px-3 divide-y divide-border/60">
                  <label
                    htmlFor="manualCountedInTotal"
                    className="flex items-center justify-between gap-3 py-3 cursor-pointer"
                  >
                    <span className="text-sm font-normal flex-1">Arvesta koondskooris</span>
                    <Switch
                      id="manualCountedInTotal"
                      checked={countedInTotal}
                      onCheckedChange={(checked) => setCountedInTotal(checked as boolean)}
                    />
                  </label>
                  <label
                    htmlFor="manualIsSmallGame"
                    className="flex items-center justify-between gap-3 py-3 cursor-pointer"
                  >
                    <span className="text-sm font-normal flex-1">Ühe punkti mäng</span>
                    <Switch
                      id="manualIsSmallGame"
                      checked={isSmallGame}
                      onCheckedChange={(checked) => setIsSmallGame(checked as boolean)}
                    />
                  </label>
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="success"
                    className="flex-1"
                    onClick={handleSaveGame}
                    disabled={!gameName.trim()}
                  >
                    Salvesta
                  </Button>
                </div>
              </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Floating "spin the wheel" button — mirrors the TabBar on the left */}
      {!loading && games.length > 0 && (
        <motion.button
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.6, type: "spring", stiffness: 160, damping: 18 }}
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.04 }}
          onClick={() => setSpinOpen(true)}
          aria-label="Keeruta ratast"
          className="fixed bottom-6 left-4 z-[9998] h-14 w-14 rounded-full flex items-center justify-center text-primary-foreground shadow-lg safe-area-bottom overflow-hidden"
          style={{
            background:
              "linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--primary) / 0.75) 100%)",
          }}
        >
          <span
            aria-hidden
            className="absolute inset-0 rounded-full bg-white/20 blur-md opacity-60"
          />
          <motion.span
            aria-hidden
            className="absolute -top-1 -right-1 text-primary-foreground/90"
            animate={{ rotate: [0, 15, -10, 0], scale: [1, 1.15, 1] }}
            transition={{ repeat: Infinity, duration: 3.2, ease: "easeInOut" }}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </motion.span>
          <Dices className="w-6 h-6 relative z-10" strokeWidth={2.25} />
        </motion.button>
      )}

      <GameSpinner open={spinOpen} onOpenChange={setSpinOpen} games={games} />
    </div>
  );
};

export default Games;
