import PlayerSheet from "@/components/PlayerSheet";
import ScoreMosaic from "@/components/ScoreMosaic";
import WrapCards from "@/components/WrapCards";
import SujefaSheet from "@/components/SujefaSheet";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings } from "@/contexts/ViewSettingsContext";
import { firePlayerConfetti } from "@/lib/confetti";
import { ConnectionError, EmptySeason, LoadingShapes } from "@/components/StateScreens";
import { useNavigate } from "react-router-dom";
import { Suspense, useEffect, useState } from "react";
import { lazyWithPreload, whenIdle } from "@/lib/lazyLoad";
import { HEADER_SPACE } from "@/components/PageHeader";

// the race chart is not the default view, so it loads when picked (or once the phone is idle)
const NightRace = lazyWithPreload(() => import("@/components/NightRace"));

const Standings = () => {
  const { view } = useViewSettings();
  const {
    totalStandings,
    sujefaStandings,
    sujefaResults,
    games,
    loading,
    loadFailed,
    refreshGames,
    updateSujefaWins,
    canEdit,
    selectedSeason
  } = useGames();
  
  // kept after closing, so the sheet does not blank out while it slides away
  const [editingPlayer, setEditingPlayer] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openPlayer, setOpenPlayer] = useState("");
  const [playerOpen, setPlayerOpen] = useState(false);
  const showPlayer = (name: string) => {
    setOpenPlayer(name);
    setPlayerOpen(true);
  };

  useEffect(() => whenIdle(NightRace.preload), []);

  const navigate = useNavigate();
  const empty = totalStandings.every((s) => s.score === 0);

  const handleEditClick = (playerName: string) => {
    setEditingPlayer(playerName);
    setDrawerOpen(true);
  };

  return (
    <div className="h-[100dvh] flex flex-col relative overflow-hidden animate-fade-in">
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-36" style={{ paddingTop: view === "overall" ? `calc(${HEADER_SPACE} + 20px)` : "1rem" }}>
        {/* the views share out the height there is, so nothing needs to scroll */}
        <div className="flex w-full max-w-lg min-h-0 flex-1 flex-col mx-auto">
          {loading ? (
            <LoadingShapes shape="bars" />
          ) : loadFailed && games.length === 0 ? (
            <ConnectionError onRetry={refreshGames} />
          ) : empty ? (
            <EmptySeason season={selectedSeason} games={games} onPick={() => navigate("/games")} />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col animate-fade-in">
              <>
                <WrapCards games={games} />
                {view === "race" ? (
                  <Suspense fallback={<LoadingShapes shape="bars" />}>
                    <NightRace
                      key={selectedSeason ?? "all"}
                      games={games}
                      standings={totalStandings}
                      sujefaResults={sujefaResults}
                      season={selectedSeason}
                      onOpenPlayer={showPlayer}
                    />
                  </Suspense>
                ) : (
                  <ScoreMosaic
                    key={selectedSeason ?? "all"}
                    standings={totalStandings}
                    sujefaStandings={sujefaStandings}
                    onEditSujefa={canEdit ? handleEditClick : undefined}
                    onOpenPlayer={showPlayer}
                  />
                )}
              </>
            </div>
          )}
        </div>
      </div>
      
      <PlayerSheet
        player={openPlayer}
        open={playerOpen}
        onOpenChange={setPlayerOpen}
        games={games}
        standings={totalStandings}
        sujefaStandings={sujefaStandings}
        season={selectedSeason}
      />

      <SujefaSheet
        player={editingPlayer}
        wins={sujefaStandings.find((s) => s.name === editingPlayer)?.wins ?? 0}
        season={selectedSeason}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onSave={(wins) => {
          const before = sujefaStandings.find((s) => s.name === editingPlayer)?.wins ?? 0;
          if (wins > before) firePlayerConfetti(editingPlayer);
          updateSujefaWins(editingPlayer, wins);
        }}
      />

    </div>
  );
};

export default Standings;
