import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, Sparkles } from "lucide-react";
import WrapStory from "@/components/WrapStory";
import { players } from "@/data/gamesData";
import type { Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { buildSessionWrap, buildYearWrap, getPlays, getSessions } from "@/lib/wrap";
import { cn } from "@/lib/utils";

const dayLabel = (end: Date) => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(end).setHours(0, 0, 0, 0)) / 86_400_000);
  if (days <= 0) return "Tänane mänguõhtu";
  if (days === 1) return "Eilne mänguõhtu";
  return "Viimane mänguõhtu";
};

/** The latest game night's story and the year's story, one tap away. */
const WrapCards = ({ games }: { games: Game[] }) => {
  const [open, setOpen] = useState<"night" | "year" | null>(null);

  const wraps = useMemo(() => {
    const plays = getPlays(games);
    const sessions = getSessions(plays);
    const latest = sessions[sessions.length - 1];
    if (!latest) return null;
    const year = latest.end.getFullYear();
    const yearPlays = plays.filter((p) => p.time.getFullYear() === year);
    const yearSessions = sessions.filter((s) => s.end.getFullYear() === year);
    return {
      latest,
      year,
      night: buildSessionWrap(latest, players, yearPlays),
      yearSlides: buildYearWrap(yearPlays, yearSessions, players, year),
    };
  }, [games]);

  if (!wraps || wraps.night.length === 0) return null;
  const champion = wraps.night.find((s) => s.kind === "champion");
  const winner = champion?.kind === "champion" ? champion.winners[0] : players[0];

  return (
    <>
      <div className="mb-4 space-y-2">
        <button
          type="button"
          onClick={() => setOpen("night")}
          className={cn("relative isolate flex h-[92px] w-full items-center gap-4 overflow-hidden rounded-[22px] px-5 text-left transition-transform active:scale-[0.97]", getPlayerTextColor(winner))}
          style={getPlayerGradientStyle(winner)}
        >
          <div className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08] mix-blend-multiply" style={grainStyle} />
          <Sparkles className="h-7 w-7 shrink-0" strokeWidth={2.2} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold opacity-75">{dayLabel(wraps.latest.end)}</span>
            <span className="block truncate text-xl font-bold">
              {champion?.kind === "champion" ? `${getDisplayName(champion.winners[0])} võitis õhtu` : "Vaata kokkuvõtet"}
            </span>
          </span>
          <ChevronRight className="h-6 w-6 shrink-0 opacity-70" strokeWidth={2.5} />
        </button>
        {wraps.yearSlides.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen("year")}
            className="flex h-12 w-full items-center justify-between rounded-[16px] px-5 text-sm font-semibold text-muted-foreground transition-transform active:scale-[0.97]"
          >
            Aasta {wraps.year} kokkuvõte
            <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
          </button>
        )}
      </div>
      <AnimatePresence>
        {open && (
          <WrapStory
            key={open}
            slides={open === "night" ? wraps.night : wraps.yearSlides}
            names={players}
            fileName={open === "night" ? "Lauakad mänguõhtu" : `Lauakad ${wraps.year}`}
            onClose={() => setOpen(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default WrapCards;
