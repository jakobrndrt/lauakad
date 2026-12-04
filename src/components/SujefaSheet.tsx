import { useEffect, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { getPlayerSlot } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { cn } from "@/lib/utils";

interface Props {
  /** kept while the sheet closes, so the content does not vanish */
  player: string;
  wins: number;
  season: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (wins: number) => void;
}

/** Corrects a player's sujefa count with − and +, no keyboard needed. */
const SujefaSheet = ({ player, wins, season, open, onOpenChange, onSave }: Props) => {
  const reducedMotion = useReducedMotion();
  const [value, setValue] = useState(wins);
  // which way the number last moved, so it rolls the right way
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    if (open) setValue(wins);
  }, [open, wins]);

  const step = (by: number) => {
    setDirection(by);
    setValue((current) => Math.max(0, current + by));
  };

  const slot = getPlayerSlot(player);
  const paper = `hsl(var(--p-${slot}-bg))`;
  const headerBackground = `linear-gradient(to bottom, transparent 55%, ${paper} 100%), ${getPlayerGradientStyle(player).background}`;
  const roundButton =
    "flex h-[68px] w-[68px] shrink-0 touch-manipulation select-none items-center justify-center rounded-full bg-card/90 shadow-[0_12px_28px_-12px_rgba(0,0,0,0.35)] transition-transform active:scale-90 disabled:opacity-35";

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className="inset-x-0 bottom-0 max-h-[96dvh] rounded-b-none rounded-t-[32px]"
        style={{ background: paper }}
        aria-describedby={undefined}
      >
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Sulge"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-transform active:scale-90"
        >
          <X className="h-5 w-5" />
        </button>

        <div className={cn("relative isolate px-5 pb-6 pt-6 text-center", getPlayerTextColor(player))} style={{ background: headerBackground }}>
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
          <DrawerTitle className="flex h-10 items-center justify-center text-base font-semibold">Sujefa</DrawerTitle>
          <p className="mt-4 font-heading text-[22px] font-bold leading-[1.5]">{getDisplayName(player)}</p>
          <p className="text-sm">{season === null ? "Kokku" : `Hooaeg ${season}`}</p>

          <div className="mt-4 flex items-center justify-between gap-2">
            <button type="button" aria-label="Vähenda" disabled={value === 0} onClick={() => step(-1)} className={roundButton}>
              <Minus className="h-7 w-7" strokeWidth={3} />
            </button>
            <output aria-live="polite" className="relative block h-[120px] min-w-0 flex-1 overflow-hidden font-score text-[110px] leading-[120px] tabular-nums">
              <AnimatePresence initial={false} custom={direction} mode="popLayout">
                <motion.span
                  key={value}
                  custom={direction}
                  variants={{
                    enter: (d: number) => ({ y: d * 60, opacity: 0 }),
                    center: { y: 0, opacity: 1 },
                    exit: (d: number) => ({ y: d * -60, opacity: 0 }),
                  }}
                  initial={reducedMotion ? false : "enter"}
                  animate="center"
                  exit="exit"
                  transition={{ type: "spring", stiffness: 500, damping: 32 }}
                  className="block w-full"
                >
                  {value}
                </motion.span>
              </AnimatePresence>
            </output>
            <button type="button" aria-label="Suurenda" onClick={() => step(1)} className={roundButton}>
              <Plus className="h-7 w-7" strokeWidth={3} />
            </button>
          </div>
        </div>

        <div className="px-4 pb-8 pt-2">
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              if (value !== wins) onSave(value);
              onOpenChange(false);
            }}
          >
            Salvesta
          </Button>
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default SujefaSheet;
