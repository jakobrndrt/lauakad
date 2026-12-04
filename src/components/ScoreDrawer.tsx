import type { FormEvent } from "react";
import { X } from "lucide-react";
import { BOX_HEIGHT, BoxFace, boxClass } from "@/components/GameBox";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { headerFill, type Sleeve } from "@/lib/sleeves";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  game: Game;
  sleeve: Sleeve;
  scores: Record<string, string>;
  onPick: (playerName: string, value: number) => void;
  onSubmit: (e: FormEvent) => void;
  /** Shows a "Kustuta" button next to the submit button, both the same width. */
  onDelete?: () => void;
}

/** Sheet for entering one round's scores, as tall as its content. */
const ScoreDrawer = ({ open, onOpenChange, title, submitLabel, game, sleeve, scores, onPick, onSubmit, onDelete }: Props) => {
  const { paper, ink, fill } = sleeve;
  const tint = (percent: number) => `color-mix(in srgb, ${paper} ${percent}%, hsl(var(--background)))`;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className="inset-x-0 bottom-0 max-h-[96dvh] rounded-b-none rounded-t-[32px]"
        style={{ background: "hsl(var(--background))" }}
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

        <form onSubmit={onSubmit} className="min-h-0 flex-auto overflow-y-auto overscroll-contain">
          <header className="relative isolate px-5 pb-5" style={{ background: headerFill(sleeve), color: ink }}>
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
            <DrawerTitle className="flex h-[72px] items-center justify-center text-base font-semibold">{title}</DrawerTitle>
            <div aria-hidden className={boxClass} style={{ height: BOX_HEIGHT + 8, background: fill, color: ink }}>
              <BoxFace game={game} />
            </div>
          </header>

          <div
            className="px-4 pb-8 pt-1"
            style={{ background: `linear-gradient(to bottom, ${paper}, ${tint(55)} 36px, ${tint(18)} 90px, hsl(var(--background)) 160px)` }}
          >
            <div className="space-y-3 rounded-[28px] bg-card/90 p-4 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
              {game.players.map((player) => (
                <div key={player.name} role="group" aria-label={getDisplayName(player.name)} className="flex items-center gap-3">
                  <span className={cn("w-20 shrink-0 truncate font-heading text-base font-bold", getPlayerTextColor(player.name))}>
                    {getDisplayName(player.name)}
                  </span>
                  <div className="flex flex-1 gap-2">
                    {(game.isSmallGame ? [0, 1] : [1, 2, 3, 4]).map((value) => {
                      const selected = scores[player.name] === value.toString();
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onPick(player.name, value)}
                          className={cn(
                            "h-12 flex-1 rounded-full font-score text-xl tabular-nums transition-all active:scale-90",
                            selected ? "text-white shadow-md" : "bg-foreground/[0.07] text-foreground",
                            !selected && scores[player.name] && "text-muted-foreground",
                          )}
                          style={selected ? { background: `hsl(var(--p-${getPlayerSlot(player.name)}-main))` } : undefined}
                        >
                          {value}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-4">
              {onDelete && (
                <Button type="button" variant="ghost" size="lg" className="flex-1 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive" onClick={onDelete}>
                  Kustuta
                </Button>
              )}
              <Button type="submit" size="lg" className="flex-1">
                {submitLabel}
              </Button>
            </div>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
};

export default ScoreDrawer;
