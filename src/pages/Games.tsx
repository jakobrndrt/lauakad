import { useState, useMemo, useEffect, useRef } from "react";
import AddGameDrawer from "@/components/AddGameDrawer";
import GameBox from "@/components/GameBox";
import GameDetail from "@/components/GameDetail";
import { useGameCovers } from "@/hooks/useGameCovers";
import { getSleeve } from "@/lib/sleeves";
import AnimatedNumber from "@/components/AnimatedNumber";

import { ConnectionError, LoadingShapes } from "@/components/StateScreens";
import ConfirmSheet from "@/components/ConfirmSheet";
import { getGameIcon } from "@/lib/gameIcons";
import { cn } from "@/lib/utils";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings } from "@/contexts/ViewSettingsContext";
import { holdKeyboard } from "@/lib/keyboard";
import { useSearchParams } from "react-router-dom";
import { ChevronDown, Plus } from "lucide-react";
import GameSpinner from "@/components/GameSpinner";
import WrapCards from "@/components/WrapCards";
import TopFade from "@/components/TopFade";
import { formatEstonianDate } from "@/lib/estonianDate";

import { motion, useScroll, useSpring, useTransform, useVelocity } from "motion/react";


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
    loadFailed,
    refreshGames,
    selectedSeason,
  } = useGames();
  const [searchParams, setSearchParams] = useSearchParams();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [gameToDelete, setGameToDelete] = useState<string | null>(null);
  const { sortBy, roundsDirection } = useViewSettings();
  const [openGameId, setOpenGameId] = useState<string>("");
  const [detailOpen, setDetailOpen] = useState(false);
  const [openedFromBox, setOpenedFromBox] = useState(false);
  const covers = useGameCovers();
  const [unplayedOpen, setUnplayedOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);

  const openDetail = (id: string, fromBox = false) => {
    setOpenedFromBox(fromBox);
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
    setDetailOpen(false);
    if (gameToDelete) deleteGame(gameToDelete);
  };
  // every season's results go with the game, not only the ones on screen
  const doomed = games.find((g) => g.id === gameToDelete);
  const doomedRounds = doomed?.players[0]?.scores.length ?? 0;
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

  if (loadFailed && !loading && games.length === 0) return <ConnectionError onRetry={refreshGames} />;

  return (
    <div className="h-[100dvh] flex flex-col relative overflow-hidden">
      <TopFade scrollY={scrollY} />
      <div ref={scrollRef} className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden pb-24">
        {!loading && (
        <header className="mx-auto max-w-2xl px-5 pt-4">
          <h1 className="text-title-xl font-bold">
            <span className="mr-2 inline-block">
              <AnimatedNumber value={totalRoundCount} duration={0.35} />
            </span>
            {totalRoundCount === 1 ? "mäng" : "mängu"}
          </h1>
          <p className="text-body-sm text-muted-foreground">{selectedSeason ? `Hooaeg ${selectedSeason}` : "Kõik hooajad"}</p>
        </header>
        )}
        <div className="max-w-2xl mx-auto p-4 pt-5 space-y-3">
          {!loading && <WrapCards games={games} />}
          {loading ? (
            <LoadingShapes />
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
                              <p className="text-caption text-muted-foreground font-medium">
                                {dateLabel}
                              </p>
                            </div>
                          )}
                          <GameBox
                            game={game}
                            sleeve={getSleeve(game.id, games)}
                            sway={sway}
                            delay={Math.max(0, Math.min(playedGames.length, 10) - 1 - index) * 0.022}
                            onOpen={() => openDetail(game.id, true)}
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
                        className="w-full flex items-center justify-between px-3 py-2.5 text-body-sm text-muted-foreground hover:text-foreground transition-colors"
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
                              onOpen={() => openDetail(game.id, true)}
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
              className="flex h-[68px] w-full items-center justify-center gap-3 rounded-[14px] border-[2.5px] border-dashed border-foreground/20 text-body font-semibold transition-transform active:scale-[0.97]"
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
          fromBox={openedFromBox}
          open={detailOpen}
          onOpenChange={setDetailOpen}
          onDelete={() => handleDeleteClick(openGame.id)}
          onToggleCountedInTotal={() => handleToggleCountedInTotal(openGame.id)}
          onAddScores={(scores) => handleAddScores(openGame.id, scores)}
          onDeleteRound={(roundIndex) => handleDeleteRound(openGame.id, roundIndex)}
          onUpdateRound={(roundIndex, scores) => handleUpdateRound(openGame.id, roundIndex, scores)}
        />
      )}

      <ConfirmSheet
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        icon={doomed && getGameIcon(doomed.name, doomed.iconUrl)}
        sleeve={doomed && getSleeve(doomed.id, games)}
        title={`Kustutada ${doomed?.name ?? ""}?`}
        confirmLabel="Kustuta mäng"
        onConfirm={handleDeleteConfirm}
        cancelLabel="Jäta alles"
      >
        {doomedRounds === 0 ? (
          "Sellel mängul pole veel tulemusi."
        ) : (
          <>
            Kaob ka {doomedRounds} {doomedRounds === 1 ? "tulemus" : "tulemust"}.
            {doomed?.countedInTotal && (
              <>
                <br />
                Üldseis arvutatakse ümber.
              </>
            )}
          </>
        )}
      </ConfirmSheet>

      <AddGameDrawer open={newGameOpen} onOpenChange={setNewGameOpen} games={games} onAdd={handleSaveGame} />

      <GameSpinner open={spinOpen} onOpenChange={setSpinOpen} games={games} covers={covers} />
    </div>
  );
};

export default Games;
