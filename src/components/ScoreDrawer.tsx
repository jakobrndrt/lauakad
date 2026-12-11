import type { FormEvent } from "react";
import { X } from "@/lib/icons";
import ResultPicker, { resultReady, type Scores } from "@/components/ResultPicker";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import type { Game } from "@/data/gamesData";
import type { Sleeve } from "@/lib/sleeves";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submitLabel: string;
  game: Game;
  sleeve: Sleeve;
  scores: Scores;
  onChange: (scores: Scores) => void;
  onSubmit: () => void;
  /** Shows a "Kustuta" button next to the submit button, both the same width. */
  onDelete?: () => void;
  /** a new result may seat a visitor; an edit of a saved one may not */
  allowGuests?: boolean;
}

/** Sheet for entering one round's result, as tall as its content. */
const ScoreDrawer = ({ open, onOpenChange, submitLabel, game, sleeve, scores, onChange, onSubmit, onDelete, allowGuests }: Props) => {
  const { paper, ink } = sleeve;
  const ready = resultReady(game, scores);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready) onSubmit();
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        className="inset-x-0 bottom-0 max-h-[96dvh] rounded-b-none rounded-t-[32px]"
        style={{ background: `linear-gradient(to bottom, ${paper}, hsl(var(--background)) 85%)` }}
        aria-describedby={undefined}
      >
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Sulge"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md tap-nav"
        >
          <X className="h-5 w-5" />
        </button>

        <form onSubmit={submit} className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 pb-8">
          <ResultPicker
            game={game}
            scores={scores}
            onChange={onChange}
            ink={ink}
            allowGuests={allowGuests}
            heading={(text) => (
              <DrawerTitle className="flex min-h-[72px] items-center justify-center px-12 text-center text-body font-bold leading-snug" style={{ color: ink }}>
                {text}
              </DrawerTitle>
            )}
          />
          <div className="flex gap-2 pt-3">
            {onDelete && (
              <Button type="button" variant="ghost" size="lg" className="flex-1 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive" onClick={onDelete}>
                Kustuta
              </Button>
            )}
            <Button type="submit" size="lg" className="flex-1 hover:opacity-90" style={{ background: ink, color: paper }} disabled={!ready}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
};

export default ScoreDrawer;
