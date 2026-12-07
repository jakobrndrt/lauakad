import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { boxClass } from "@/components/GameBox";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import type { Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { useVisibleViewport } from "@/hooks/useVisibleViewport";
import { releaseKeyboard } from "@/lib/keyboard";
import { headerFill, newSleeve } from "@/lib/sleeves";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  games: Game[];
  onAdd: (name: string, countedInTotal: boolean, isSmallGame: boolean) => Promise<void>;
}

const AddGameDrawer = ({ open, onOpenChange, games, onAdd }: Props) => {
  const input = useRef<HTMLInputElement>(null);
  const { height, keyboard } = useVisibleViewport();

  // iOS can ignore a focus made while the sheet is still moving, so we ask again once it
  // has settled, and keep the stand-in keyboard until the name field really has focus.
  const focusName = () => {
    input.current?.focus({ preventScroll: true });
    if (input.current && document.activeElement === input.current) releaseKeyboard();
  };

  useEffect(() => {
    if (!open) return;
    const timers = [100, 550].map((delay) => window.setTimeout(focusName, delay));
    return () => timers.forEach(window.clearTimeout);
  }, [open]);

  return (
    // we place the sheet above the keyboard ourselves, vaul's own handling jumps around on iOS
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent
        // the sheet reaches the very bottom and pads itself, so nothing shows through
        // around the keyboard and the bar iOS floats above it
        className="inset-x-0 bottom-0 rounded-b-none rounded-t-[32px] [transition:padding_0.25s_ease-out]"
        style={{ background: "hsl(var(--background))", paddingBottom: keyboard, maxHeight: height - 8 + keyboard }}
        aria-describedby={undefined}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          focusName();
        }}
      >
        {/* mounted only while open, so the form starts empty every time */}
        <Form inputRef={input} keyboardOpen={keyboard > 0} games={games} onAdd={onAdd} onClose={() => onOpenChange(false)} />
      </DrawerContent>
    </Drawer>
  );
};

interface FormProps {
  inputRef: RefObject<HTMLInputElement>;
  keyboardOpen: boolean;
  games: Game[];
  onAdd: Props["onAdd"];
  onClose: () => void;
}

const Form = ({ inputRef, keyboardOpen, games, onAdd, onClose }: FormProps) => {
  const [name, setName] = useState("");
  const [countedInTotal, setCountedInTotal] = useState(false);
  const [isSmallGame, setIsSmallGame] = useState(false);
  const [saving, setSaving] = useState(false);
  const reducedMotion = useReducedMotion();
  const hop = useAnimationControls();

  // Fixed for as long as the form is open, even once the new game arrives in the list.
  const [sleeve] = useState(() => newSleeve(games));
  const { paper, ink, fill } = sleeve;

  const trimmed = name.trim();
  const exists = !saving && games.some((g) => g.name.toLowerCase() === trimmed.toLowerCase());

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
        <header className="relative isolate px-5 pb-5" style={{ background: headerFill(sleeve), color: ink }}>
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
          <DrawerTitle className="flex h-[72px] items-center justify-center text-body font-semibold">
            Lisa uus mäng
          </DrawerTitle>

          {/* the new box is the input: you write straight onto it */}
          {/* no fade-in: iOS may not give a caret to something invisible */}
          <motion.div
            className="py-8"
            initial={reducedMotion ? false : { y: -90, rotate: -5 }}
            animate={{ y: 0, rotate: 0 }}
            transition={{ delay: 0.05, type: "spring", stiffness: 340, damping: 18 }}
          >
            <motion.div animate={hop}>
              <label
                className={`${boxClass} cursor-text justify-center`}
                style={{ height: 76, background: fill, color: ink, boxShadow: "0 14px 24px -8px rgba(60,40,20,0.35), inset 0 -5px 0 rgba(0,0,0,0.07), inset 0 2px 0 rgba(255,255,255,0.7)" }}
              >
                <span aria-hidden className="absolute inset-y-0 left-2 w-px bg-black/[0.07]" />
                <span aria-hidden className="absolute inset-y-0 right-2 w-px bg-black/[0.07]" />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/[0.05] via-white/10 to-black/[0.05]" />
                <span aria-hidden className="absolute inset-0 opacity-50 mix-blend-overlay" style={grainStyle} />
                <input
                  ref={inputRef}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Mängu nimi"
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint="done"
                  className="relative w-full min-w-0 border-0 bg-transparent px-8 text-center font-heading text-title-xl font-bold outline-none"
                  style={{ color: ink, caretColor: ink }}
                />
                {isSmallGame && (
                  <span aria-hidden className="absolute right-5 font-heading text-title-xl font-bold opacity-70">
                    *
                  </span>
                )}
              </label>
            </motion.div>
          </motion.div>
          {exists && <p className="pt-3 text-center text-body-sm">Selle nimega mäng on juba olemas.</p>}
        </header>

        <div
          className={`px-4 pt-1 ${keyboardOpen ? "pb-4" : "pb-8"}`}
          style={{ background: `linear-gradient(to bottom, ${paper}, ${tint(55)} 36px, ${tint(18)} 90px, hsl(var(--background)) 160px)` }}
        >
          <div
            // keeps the keyboard up while flipping a switch
            onMouseDown={(e) => e.preventDefault()}
            className="divide-y divide-border/60 rounded-[28px] bg-card/90 px-5 py-1 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl"
          >
            {[
              { id: "newCounted", label: "Arvesta koondskooris", checked: countedInTotal, set: setCountedInTotal },
              { id: "newSmall", label: "Ühe punkti mäng", checked: isSmallGame, set: setIsSmallGame },
            ].map(({ id, label, checked, set }) => (
              <label key={id} htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3 py-3">
                <span className="flex-1 text-body-sm">{label}</span>
                <Switch
                  id={id}
                  checked={checked}
                  onCheckedChange={(value) => {
                    set(value);
                    // the switch takes focus; hand it back so the keyboard stays up
                    if (keyboardOpen) inputRef.current?.focus({ preventScroll: true });
                  }}
                />
              </label>
            ))}
          </div>

          <Button type="submit" size="lg" className="mt-4 w-full" disabled={!trimmed || exists || saving}>
            Lisa mäng
          </Button>
        </div>
      </form>
    </>
  );
};

export default AddGameDrawer;
