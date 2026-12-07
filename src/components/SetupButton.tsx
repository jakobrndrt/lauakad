import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useLocation } from "react-router-dom";
import SetupSheet from "@/components/SetupSheet";
import { useGames } from "@/contexts/GamesContext";

/** Sits beside the navigation button and shows which season is on screen. */
const SetupButton = () => {
  const { pathname } = useLocation();
  const { selectedSeason } = useGames();
  const [open, setOpen] = useState(false);
  const season = selectedSeason?.toString() ?? "Kokku";

  return (
    <>
      <div className="safe-area-bottom fixed bottom-0 right-[88px] z-[9997] pb-5">
        <button
          type="button"
          aria-label={`Seaded, hooaeg ${season}`}
          onClick={() => setOpen(true)}
          className="flex h-[72px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-full border border-black/[0.06] bg-white/95 text-foreground shadow-[0_10px_28px_-12px_rgba(60,35,15,0.45)] transition-transform active:scale-90"
        >
          <SlidersHorizontal className="h-6 w-6" />
          <span className="text-caption font-semibold leading-none">{season}</span>
        </button>
      </div>
      <SetupSheet page={pathname === "/games" ? "games" : "scores"} open={open} onOpenChange={setOpen} />
    </>
  );
};

export default SetupButton;
