import { useEffect, useState, type FormEvent } from "react";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { BOX_HEIGHT, BoxFace, boxClass, boxLie } from "@/components/GameBox";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import type { Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getSleeve, newSleeve } from "@/lib/sleeves";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  games: Game[];
  onAdd: (name: string, countedInTotal: boolean, isSmallGame: boolean) => Promise<void>;
}

const AddGameDrawer = ({ open, onOpenChange, games, onAdd }: Props) => (
  <Drawer open={open} onOpenChange={onOpenChange}>
    <DrawerContent
      className="inset-x-0 bottom-0 max-h-[96dvh] rounded-b-none rounded-t-[32px]"
      style={{ background: "hsl(var(--background))" }}
      aria-describedby={undefined}
    >
      {/* mounted only while open, so the form starts empty every time */}
      <Form games={games} onAdd={onAdd} onClose={() => onOpenChange(false)} />
    </DrawerContent>
  </Drawer>
);

const Form = ({ games, onAdd, onClose }: { games: Game[]; onAdd: Props["onAdd"]; onClose: () => void }) => {
  const [name, setName] = useState("");
  const [countedInTotal, setCountedInTotal] = useState(false);
  const [isSmallGame, setIsSmallGame] = useState(false);
  const [saving, setSaving] = useState(false);
  const reducedMotion = useReducedMotion();
  const hop = useAnimationControls();

  // Fixed for as long as the form is open, even once the new game arrives in the list.
  const [[paper, ink]] = useState(() => newSleeve(games));
  const [below] = useState(() => games.slice(0, 2));

  const trimmed = name.trim();
  const exists = !saving && games.some((g) => g.name.toLowerCase() === trimmed.toLowerCase());
  const preview: Game = { id: "new", name: trimmed || "Uus mäng", players: [], countedInTotal, isSmallGame };

  // The box gives a little hop whenever something on it changes.
  useEffect(() => {
    if (!reducedMotion && (name || isSmallGame)) {
      hop.start({ y: [0, -7, 0], rotate: [0, name.length % 2 ? 1.2 : -1.2, 0], transition: { duration: 0.25 } });
    }
  }, [name, isSmallGame, reducedMotion, hop]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed || exists || saving) return;
    setSaving(true);
    await onAdd(trimmed, countedInTotal, isSmallGame);
    setSaving(false);
  };

  const tint = (percent: number) => `color-mix(in srgb, ${paper} ${percent}%, hsl(var(--background)))`;

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        aria-label="Sulge"
        className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-transform active:scale-90"
      >
        <X className="h-5 w-5" />
      </button>

      <form onSubmit={submit} className="min-h-0 flex-auto overflow-y-auto overscroll-contain">
        <header className="relative isolate px-5 pb-5" style={{ background: paper, color: ink }}>
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
          <DrawerTitle className="flex h-[72px] items-center justify-center text-base font-semibold">
            Lisa uus mäng
          </DrawerTitle>

          {/* the new box lands on top of the stack */}
          <div aria-hidden className="pb-5 pt-6">
            <motion.div
              initial={reducedMotion ? false : { y: -120, rotate: -6, opacity: 0 }}
              animate={{ y: 0, rotate: -1, opacity: 1 }}
              transition={{ delay: 0.25, type: "spring", stiffness: 340, damping: 18 }}
              className="relative z-10"
            >
              <motion.div animate={hop}>
                <div className={boxClass} style={{ height: BOX_HEIGHT + 8, background: paper, color: ink, boxShadow: "0 14px 22px -8px rgba(0,0,0,0.55), inset 0 -5px 0 rgba(0,0,0,0.2), inset 0 3px 0 rgba(255,255,255,0.35)" }}>
                  <BoxFace game={preview} />
                </div>
              </motion.div>
            </motion.div>
            {below.map((game) => {
              const lie = boxLie(game.name);
              const [background, color] = getSleeve(game.id, games);
              return (
                <div key={game.id} className={`${boxClass} mx-auto mt-0.5`} style={{ height: BOX_HEIGHT, width: `${lie.width}%`, left: lie.shift * 2, background, color }}>
                  <BoxFace game={game} />
                </div>
              );
            })}
          </div>

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mängu nimi"
            aria-label="Mängu nimi"
            autoFocus
            enterKeyHint="done"
            className="h-[52px] w-full rounded-full border-0 px-5 text-center text-base font-semibold outline-none placeholder:font-normal placeholder:text-current placeholder:opacity-60 focus-visible:ring-2 focus-visible:ring-current"
            style={{ background: `${ink}29`, color: ink }}
          />
          {exists && <p className="pt-2 text-center text-sm">Selle nimega mäng on juba olemas.</p>}

          <Button
            type="submit"
            size="lg"
            className="mt-3 w-full hover:opacity-90"
            style={{ background: ink, color: paper }}
            disabled={!trimmed || exists || saving}
          >
            Lisa mäng
          </Button>
        </header>

        <div
          className="px-4 pb-8 pt-1"
          style={{ background: `linear-gradient(to bottom, ${paper}, ${tint(55)} 36px, ${tint(18)} 90px, hsl(var(--background)) 160px)` }}
        >
          <div className="divide-y divide-border/60 rounded-[28px] bg-card/90 px-5 py-1 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl">
            {[
              { id: "newCounted", label: "Arvesta koondskooris", checked: countedInTotal, set: setCountedInTotal },
              { id: "newSmall", label: "Ühe punkti mäng", checked: isSmallGame, set: setIsSmallGame },
            ].map(({ id, label, checked, set }) => (
              <label key={id} htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3 py-3.5">
                <span className="flex-1 text-sm">{label}</span>
                <Switch id={id} checked={checked} onCheckedChange={set} />
              </label>
            ))}
          </div>
        </div>
      </form>
    </>
  );
};

export default AddGameDrawer;
