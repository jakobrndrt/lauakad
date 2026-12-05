import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import Segmented from "@/components/Segmented";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings, type GameSort, type StandingsView } from "@/contexts/ViewSettingsContext";

const SEASONS = [
  { value: "2025", label: "2025" },
  { value: "2026", label: "2026" },
  { value: "all", label: "Kokku" },
];

interface Props {
  page: "scores" | "games";
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** What a page shows: its view or sorting, and the season. */
const SetupSheet = ({ page, open, onOpenChange }: Props) => {
  const { selectedSeason, setSelectedSeason } = useGames();
  const { view, setView, sortBy, roundsDirection, chooseSort } = useViewSettings();
  const closing = useRef<number>();
  useEffect(() => () => window.clearTimeout(closing.current), []);

  // a view is one choice, so the sheet gets out of the way once the pill has slid over
  const pickView = (next: StandingsView) => {
    setView(next);
    window.clearTimeout(closing.current);
    closing.current = window.setTimeout(() => onOpenChange(false), 180);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent aria-describedby={undefined}>
        <div className="flex items-center gap-3 p-4 pb-3">
          <DrawerTitle className="flex-1 font-heading text-lg leading-[1.6]">Seaded</DrawerTitle>
          <button
            type="button"
            aria-label="Sulge"
            onClick={() => onOpenChange(false)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground/[0.07] transition-transform active:scale-90"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-4 pb-6">
          {page === "scores" ? (
            <Segmented<StandingsView>
              label="Vaade"
              value={view}
              onChange={pickView}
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
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default SetupSheet;
