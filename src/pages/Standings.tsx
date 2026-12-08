import PlayerSheet from "@/components/PlayerSheet";
import NightRace from "@/components/NightRace";
import ScoreMosaic from "@/components/ScoreMosaic";
import WrapCards from "@/components/WrapCards";
import SujefaSheet from "@/components/SujefaSheet";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings } from "@/contexts/ViewSettingsContext";
import { firePlayerConfetti } from "@/lib/confetti";
import { ConnectionError, EmptySeason, LoadingShapes } from "@/components/StateScreens";
import { useNavigate } from "react-router-dom";
import { useState } from "react";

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

  const navigate = useNavigate();
  const empty = totalStandings.every((s) => s.score === 0);

  const handleEditClick = (playerName: string) => {
    setEditingPlayer(playerName);
    setDrawerOpen(true);
  };

  return (
    <div className="h-[100dvh] flex flex-col relative overflow-hidden animate-fade-in">
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pb-24 pt-4">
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
                {view === "overall" && (
                  <header className="shrink-0 px-5 pb-4">
                    <h1 className="text-title-xl font-bold">Üldseis</h1>
                    <p className="text-body-sm text-muted-foreground">{selectedSeason ? `Hooaeg ${selectedSeason}` : "Kõik hooajad"}</p>
                  </header>
                )}
                <WrapCards games={games} />
                {view === "race" ? (
                  <NightRace
                    key={selectedSeason ?? "all"}
                    games={games}
                    standings={totalStandings}
                    sujefaResults={sujefaResults}
                    season={selectedSeason}
                    onOpenPlayer={showPlayer}
                  />
                ) : (
                  <ScoreMosaic
                    key={selectedSeason ?? "all"}
                    standings={totalStandings}
                    sujefaStandings={sujefaStandings}
                    onEditSujefa={handleEditClick}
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
