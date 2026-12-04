import { et } from "date-fns/locale";
import { toDayKey } from "@/lib/sessionDate";
import PlayerSheet from "@/components/PlayerSheet";
import NightRace from "@/components/NightRace";
import ScoreMosaic from "@/components/ScoreMosaic";
import ViewSwitch, { type StandingsView } from "@/components/ViewSwitch";
import SeasonFilter from "@/components/SeasonFilter";
import ColorPicker from "@/components/ColorPicker";
import { getDisplayName } from "@/lib/playerNames";

import { useGames } from "@/contexts/GamesContext";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerFooter } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import characterC from "@/assets/character-c.png";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { formatEstonianDate } from "@/lib/estonianDate";
import { Settings } from "lucide-react";

const Standings = () => {
  const {
    totalStandings,
    sujefaStandings,
    games,
    loading,
    updateSujefaWins,
    playDates,
    addPlayDate,
    removePlayDate,
    selectedSeason
  } = useGames();
  
  const [editingPlayer, setEditingPlayer] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [dayToRemove, setDayToRemove] = useState<Date | null>(null);
  const lastPlayedDate = playDates[0];

  // Tap an empty day to add it, a marked day to remove it (after confirming).
  const handleDayClick = (day: Date, modifiers: { played?: boolean; disabled?: boolean }) => {
    if (modifiers.disabled) return;
    if (modifiers.played) {
      setCalendarOpen(false);
      setDayToRemove(day);
    } else {
      addPlayDate(toDayKey(day));
    }
  };
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [view, setView] = useState<StandingsView>("race");
  const [openPlayer, setOpenPlayer] = useState("");
  const [playerOpen, setPlayerOpen] = useState(false);
  const showPlayer = (name: string) => {
    setOpenPlayer(name);
    setPlayerOpen(true);
  };

  const handleEditClick = (playerName: string, currentWins: number) => {
    setEditingPlayer(playerName);
    setEditValue(currentWins.toString());
    setDrawerOpen(true);
  };

  const handleSave = () => {
    if (editingPlayer) {
      const newWins = parseInt(editValue) || 0;
      updateSujefaWins(editingPlayer, newWins);
      setDrawerOpen(false);
      setEditingPlayer(null);
      setEditValue("");
    }
  };

  return (
    <div className="h-[100dvh] flex flex-col relative overflow-hidden animate-fade-in">
      <div className="flex-shrink-0 z-20">
        <div>
          <div className="max-w-2xl mx-auto px-6 pt-6 pb-4 flex items-end justify-between gap-3 min-h-[100px]">
            <div className="text-left min-w-0">
              <p className="text-xs text-muted-foreground mb-1">
                Viimati mängisime
              </p>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <button className="font-heading text-base text-foreground hover:opacity-70 transition-opacity">
                    {lastPlayedDate ? formatEstonianDate(lastPlayedDate) : "..."}
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    defaultMonth={lastPlayedDate}
                    modifiers={{ played: playDates }}
                    modifiersClassNames={{ played: "!bg-emerald-600 !text-white font-semibold" }}
                    locale={et}
                    onDayClick={handleDayClick}
                    disabled={{ after: new Date() }}
                    weekStartsOn={1}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>
           <div className="flex items-center gap-2">
             <button
               onClick={() => setColorPickerOpen(true)}
               className="p-2 rounded-full hover:bg-secondary transition-colors"
             >
               <Settings className="w-5 h-5 text-muted-foreground" />
             </button>
             <SeasonFilter />
           </div>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-3xl flex flex-col flex-1 min-h-0 overflow-y-auto overscroll-contain relative z-10 pb-20 mx-2 mb-2 shadow-lg">
        {/* the views share out the height there is, so nothing needs to scroll */}
        <div className="flex w-full max-w-lg min-h-0 flex-1 flex-col mx-auto">
          {loading ? (
            <div className="p-6 text-center text-muted-foreground animate-pulse">
              Laadimine...
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col animate-fade-in">
              <>
                <ViewSwitch view={view} onChange={setView} />
                {view === "race" ? (
                  <NightRace
                    key={selectedSeason ?? "all"}
                    games={games}
                    standings={totalStandings}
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
      
      <div className="fixed bottom-20 right-0 w-[700px] max-w-[75vw] opacity-[0.08] pointer-events-none z-0 grayscale">
        <img src={characterC} alt="" className="w-full h-auto" />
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

      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Muuda Sujefa tulemust</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">{getDisplayName(editingPlayer)}</label>
              <Input 
                type="number" 
                value={editValue} 
                onChange={e => setEditValue(e.target.value)} 
                placeholder="Võitude arv" 
                min="0" 
                autoFocus 
              />
            </div>
          </div>
          <DrawerFooter className="flex flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDrawerOpen(false)}>
              Tühista
            </Button>
            <Button variant="success" className="flex-1" onClick={handleSave}>
              Salvesta
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Color Picker Drawer */}
      <Drawer open={colorPickerOpen} onOpenChange={setColorPickerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Mängijate värvid</DrawerTitle>
          </DrawerHeader>
          <div className="p-4 pb-8 max-h-[70vh] overflow-y-auto">
            <ColorPicker />
          </div>
        </DrawerContent>
      </Drawer>

      <Drawer open={dayToRemove !== null} onOpenChange={(open) => !open && setDayToRemove(null)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Eemalda mängupäev</DrawerTitle>
          </DrawerHeader>
          <p className="p-4 text-sm text-muted-foreground text-center">
            Kas eemaldada {dayToRemove && formatEstonianDate(dayToRemove)}? Tulemused jäävad alles.
          </p>
          <DrawerFooter className="flex flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setDayToRemove(null)}>
              Tühista
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              onClick={() => {
                if (dayToRemove) removePlayDate(toDayKey(dayToRemove));
                setDayToRemove(null);
              }}
            >
              Eemalda
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
};

export default Standings;
