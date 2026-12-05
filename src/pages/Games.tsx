import { useState, useMemo, useEffect, useRef } from "react";
import AddGameDrawer from "@/components/AddGameDrawer";
import GameBox from "@/components/GameBox";
import GameDetail from "@/components/GameDetail";
import { useGameCovers } from "@/hooks/useGameCovers";
import { getSleeve } from "@/lib/sleeves";
import AnimatedNumber from "@/components/AnimatedNumber";
import SeasonFilter from "@/components/SeasonFilter";

import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useGames } from "@/contexts/GamesContext";
import { holdKeyboard } from "@/lib/keyboard";
import { useToast } from "@/hooks/use-toast";
import { useSearchParams } from "react-router-dom";
import { ListOrdered, Users, CalendarDays, ChevronDown, Plus } from "lucide-react";
import GameSpinner from "@/components/GameSpinner";
import { formatEstonianDate } from "@/lib/estonianDate";

import { motion, useScroll, useSpring, useTransform, useVelocity } from "motion/react";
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
  const [openGameId, setOpenGameId] = useState<string>("");
  const [detailOpen, setDetailOpen] = useState(false);
  const covers = useGameCovers();
  const [unplayedOpen, setUnplayedOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);

  const openDetail = (id: string) => {
    setOpenGameId(id);
    setDetailOpen(true);
  };

  useEffect(() => {
    const gameName = searchParams.get("game");
    const wantsNew = searchParams.get("new");
    if (searchParams.get("spin")) {
      setSpinOpen(true);
      setSearchParams({}, { replace: true });
    }
    if (gameName) {
      const game = games.find((g) => g.name === gameName);
      if (game) openDetail(game.id);
      setSearchParams({});
    }
    if (wantsNew) {
      setNewGameOpen(true);
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  // Scrolling nudges the stack, and it wobbles back into place.
  const scrollRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ container: scrollRef });
  const scrollSpeed = useVelocity(scrollY);
  const sway = useSpring(useTransform(scrollSpeed, [-1800, 0, 1800], [-1, 0, 1]), { stiffness: 260, damping: 9 });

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

  const handleSaveGame = async (name: string, countedInTotal: boolean, isSmallGame: boolean) => {
    const created = await addGame(name, countedInTotal, isSmallGame);
    setNewGameOpen(false);

    // Auto-open the newly created game so the user can immediately see/use it.
    if (created?.id) openDetail(created.id);
  };

  const openGame = seasonFilteredGames.find((g) => g.id === openGameId);

  const totalRoundCount = playedGames.reduce((sum, g) => sum + (g.players[0]?.scores.length || 0), 0);

  return (
    <div className="h-[100dvh] flex flex-col relative overflow-hidden">
      {/* Fixed-position toolbar */}
      <div className="flex-shrink-0 z-20">
        <div>
          <div className="max-w-2xl mx-auto px-6 pt-6 pb-4 flex items-end justify-between min-h-[100px]">
            <div className="text-left min-w-0">
              <p className="text-xs text-muted-foreground mb-1">
                Mängitud
              </p>
              <p className="font-heading text-base text-foreground">
                <span className="mr-1.5 inline-block font-bold">
                  <AnimatedNumber value={totalRoundCount} duration={0.35} />
                </span>
                {totalRoundCount === 1 ? "mäng" : "mängu"}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {!loading && games.length > 0 && (
                <div className="flex items-center rounded-full bg-foreground/[0.07] p-1">
                  {[
                    {
                      key: "rounds",
                      Icon: ListOrdered,
                      label: roundsDirection === "asc" ? "Sort by rounds (least to most)" : "Sort by rounds (most to least)",
                    },
                    { key: "winner", Icon: Users, label: "Sort by winner" },
                    { key: "date", Icon: CalendarDays, label: "Sort by date played" },
                  ].map(({ key, Icon, label }) => (
                    <button
                      key={key}
                      aria-label={label}
                      aria-pressed={sortBy === key}
                      onClick={() => {
                        if (key === "rounds" && sortBy === "rounds") {
                          setRoundsDirection((prev) => (prev === "desc" ? "asc" : "desc"));
                          return;
                        }
                        if (key === "rounds") setRoundsDirection("desc");
                        setSortBy(key);
                      }}
                      className={cn(
                        "relative flex h-8 w-10 items-center justify-center rounded-full",
                        sortBy === key ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {sortBy === key && (
                        <motion.span
                          layoutId="sort-thumb"
                          className="absolute inset-0 rounded-full bg-white shadow-sm"
                          transition={{ type: "spring", stiffness: 500, damping: 35 }}
                        />
                      )}
                      <Icon
                        className={cn(
                          "relative h-4 w-4 transition-transform",
                          key === "rounds" && sortBy === "rounds" && roundsDirection === "asc" && "rotate-180",
                        )}
                      />
                    </button>
                  ))}
                </div>
              )}
              <SeasonFilter />
            </div>
          </div>
        </div>
      </div>

      {/* White content area */}
      <div ref={scrollRef} className="bg-card rounded-3xl flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-24 relative z-10 mx-2 mb-2 shadow-lg">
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
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-0"
                >
                  <div className="flex flex-col">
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
                        <div key={game.id} className="flex flex-col">
                          {showDivider && <div className="h-4" aria-hidden="true" />}
                          {sortBy === "date" && isNewDateGroup && (
                            <div className={cn("px-1 pb-2 pt-1", index > 0 ? "pt-2" : "pt-0")}>
                              <p className="text-xs text-muted-foreground font-medium">
                                {dateLabel}
                              </p>
                            </div>
                          )}
                          <GameBox
                            game={game}
                            sleeve={getSleeve(game.id, games)}
                            sway={sway}
                            delay={Math.max(0, Math.min(playedGames.length, 10) - 1 - index) * 0.022}
                            onOpen={() => openDetail(game.id)}
                          />
                        </div>
                      );
                    })}
                  </div>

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
                        <div className="mt-2 flex flex-col">
                          {unplayedGames.map((game, index) => (
                            <GameBox
                              key={game.id}
                              game={game}
                              sleeve={getSleeve(game.id, games)}
                              sway={sway}
                              delay={Math.max(0, Math.min(unplayedGames.length, 10) - 1 - index) * 0.022}
                              onOpen={() => openDetail(game.id)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })()
          )}
          {!loading && (
            <button
              type="button"
              onClick={() => {
                holdKeyboard();
                setNewGameOpen(true);
              }}
              className="flex h-[68px] w-full items-center justify-center gap-3 rounded-[14px] border-[2.5px] border-dashed border-foreground/20 text-base font-semibold transition-transform active:scale-[0.97]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-foreground text-background">
                <Plus className="h-5 w-5" strokeWidth={2.5} />
              </span>
              Lisa uus mäng
            </button>
          )}
        </div>
      </div>

      {openGame && (
        <GameDetail
          key={openGame.id}
          game={openGame}
          sleeve={getSleeve(openGame.id, games)}
          coverUrl={covers[openGame.id]}
          open={detailOpen}
          onOpenChange={setDetailOpen}
          onDelete={() => {
            setDetailOpen(false);
            handleDeleteClick(openGame.id);
          }}
          onToggleCountedInTotal={() => handleToggleCountedInTotal(openGame.id)}
          onAddScores={(scores) => handleAddScores(openGame.id, scores)}
          onDeleteRound={(roundIndex) => handleDeleteRound(openGame.id, roundIndex)}
          onUpdateRound={(roundIndex, scores) => handleUpdateRound(openGame.id, roundIndex, scores)}
        />
      )}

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

      <AddGameDrawer open={newGameOpen} onOpenChange={setNewGameOpen} games={games} onAdd={handleSaveGame} />

      <GameSpinner open={spinOpen} onOpenChange={setSpinOpen} games={games} covers={covers} />
    </div>
  );
};

export default Games;
