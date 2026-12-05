import { useLayoutEffect, useState } from "react";
import { et } from "date-fns/locale";
import { CalendarDays, ChevronLeft, ChevronRight, Palette, X, type LucideIcon } from "lucide-react";
import ColorPicker from "@/components/ColorPicker";
import Segmented from "@/components/Segmented";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings, type GameSort, type StandingsView } from "@/contexts/ViewSettingsContext";
import { formatEstonianDate } from "@/lib/estonianDate";
import { toDayKey } from "@/lib/sessionDate";

const SEASONS = [
  { value: "2025", label: "2025" },
  { value: "2026", label: "2026" },
  { value: "all", label: "Kokku" },
];

type Screen = "main" | "days" | "colors";
const TITLES: Record<Screen, string> = { main: "Seaded", days: "Mängupäevad", colors: "Mängijate värvid" };

const Row = ({ icon: Icon, label, detail, onClick }: { icon: LucideIcon; label: string; detail?: string; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="flex h-14 w-full items-center gap-3 px-1 text-left transition-opacity active:opacity-60">
    <Icon className="h-5 w-5 shrink-0" />
    <span className="flex-1 text-[16px] font-semibold">{label}</span>
    {detail && <span className="truncate text-sm text-muted-foreground">{detail}</span>}
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
  </button>
);

/** Marked days are game days: tap an empty day to add it, a marked one to remove it. */
const PlayDays = () => {
  const { playDates, addPlayDate, removePlayDate } = useGames();
  const [removing, setRemoving] = useState<Date | null>(null);

  return (
    <div className="flex flex-col items-center">
      <Calendar
        defaultMonth={playDates[0]}
        modifiers={{ played: playDates }}
        modifiersClassNames={{ played: "!bg-emerald-600 !text-white font-semibold" }}
        locale={et}
        onDayClick={(day, modifiers) => {
          if (modifiers.disabled) return;
          if (modifiers.played) setRemoving(day);
          else {
            setRemoving(null);
            addPlayDate(toDayKey(day));
          }
        }}
        disabled={{ after: new Date() }}
        weekStartsOn={1}
        className="pointer-events-auto"
      />
      {removing && (
        <div className="w-full">
          <p className="mb-3 text-center text-sm text-muted-foreground">
            Kas eemaldada {formatEstonianDate(removing)}? Tulemused jäävad alles.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" onClick={() => setRemoving(null)}>
              Tühista
            </Button>
            <Button
              variant="destructive"
              size="lg"
              className="flex-1"
              onClick={() => {
                removePlayDate(toDayKey(removing));
                setRemoving(null);
              }}
            >
              Eemalda
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

interface Props {
  page: "scores" | "games";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Everything that changes what a page shows. The rarer things sit one step further in. */
const SetupSheet = ({ page, open, onOpenChange }: Props) => {
  const { selectedSeason, setSelectedSeason, playDates } = useGames();
  const { view, setView, sortBy, roundsDirection, chooseSort } = useViewSettings();
  const [screen, setScreen] = useState<Screen>("main");
  const round = "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground/[0.07] transition-transform active:scale-90";

  // always opens on the first screen; reset on opening, so it does not change while sliding away
  useLayoutEffect(() => {
    if (open) setScreen("main");
  }, [open]);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent aria-describedby={undefined}>
        <div className="flex items-center gap-3 p-4 pb-3">
          {screen !== "main" && (
            <button type="button" aria-label="Tagasi" onClick={() => setScreen("main")} className={round}>
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}
          <DrawerTitle className="flex-1 font-heading text-lg leading-[1.6]">{TITLES[screen]}</DrawerTitle>
          <button type="button" aria-label="Sulge" onClick={() => onOpenChange(false)} className={round}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[72dvh] overflow-y-auto px-4 pb-6" data-vaul-no-drag={screen === "main" ? undefined : ""}>
          {screen === "days" ? (
            <PlayDays />
          ) : screen === "colors" ? (
            <ColorPicker />
          ) : (
            <div className="space-y-5">
              {page === "scores" ? (
                <Segmented<StandingsView>
                  label="Vaade"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "race", label: "Võidusõit" },
                    { value: "overall", label: "Üldseis" },
                  ]}
                />
              ) : (
                <Segmented<GameSort>
                  label="Järjesta"
                  stacked
                  value={sortBy}
                  onChange={chooseSort}
                  options={[
                    { value: "rounds", label: sortBy === "rounds" && roundsDirection === "asc" ? "Vähim mängitud ↑" : "Enim mängitud ↓" },
                    { value: "winner", label: "Liidri järgi" },
                    { value: "date", label: "Viimati mängitud" },
                  ]}
                />
              )}
              <Segmented
                label="Hooaeg"
                value={selectedSeason?.toString() ?? "all"}
                onChange={(value) => setSelectedSeason(value === "all" ? null : parseInt(value))}
                options={SEASONS}
              />
              {page === "scores" && (
                <div className="divide-y divide-border border-t border-border">
                  <Row
                    icon={CalendarDays}
                    label="Mängupäevad"
                    detail={playDates[0] ? `viimati ${formatEstonianDate(playDates[0])}` : undefined}
                    onClick={() => setScreen("days")}
                  />
                  <Row icon={Palette} label="Mängijate värvid" onClick={() => setScreen("colors")} />
                </div>
              )}
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default SetupSheet;
