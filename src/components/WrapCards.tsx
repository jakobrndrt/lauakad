import { useEffect, useState } from "react";
import { AnimatePresence } from "motion/react";
import { CalendarDays, Sparkles } from "@/lib/icons";
import WrapStory from "@/components/LazyWrapStory";
import { whenIdle, WrapStory as WrapStoryPart } from "@/lib/lazyLoad";
import { useWrapData } from "@/hooks/useWrapData";
import { players } from "@/data/gamesData";
import type { Game } from "@/data/gamesData";

/** The whole group's stories, the latest game night and the year. Each player's own story lives in their sheet. */
const WrapCards = ({ games }: { games: Game[] }) => {
  const [open, setOpen] = useState<"night" | "year" | null>(null);
  const wraps = useWrapData(games, null);
  const hasStory = !!wraps && wraps.night.length > 0;

  // fetch the story while the phone is idle, so a tap on a card opens it at once
  useEffect(() => (hasStory ? whenIdle(WrapStoryPart.preload) : undefined), [hasStory]);

  if (!wraps || !hasStory) return null;
  const items = [
    { id: "night" as const, label: "Viimane õhtu", Icon: Sparkles },
    ...(wraps.yearSlides.length > 0 ? [{ id: "year" as const, label: `Aasta ${wraps.year}`, Icon: CalendarDays }] : []),
  ];

  return (
    <>
      <div className="flex shrink-0 gap-2 px-5 pb-3">
        {items.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setOpen(id)}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-card/90 text-body-sm font-semibold shadow-[0_8px_24px_-12px_rgba(0,0,0,0.3)] tap-button"
          >
            <Icon className="h-4 w-4" strokeWidth={2.4} />
            {label}
          </button>
        ))}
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
