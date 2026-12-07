import { useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Dices, Layers, Plus, Trophy, X, type LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { holdKeyboard } from "@/lib/keyboard";
import { cn } from "@/lib/utils";

const HOLD_MS = 250;
const glass = "border border-black/[0.06] bg-white/95 shadow-[0_10px_28px_-12px_rgba(60,35,15,0.45)]";
const pop = { type: "spring", stiffness: 650, damping: 36 } as const;
/** keeps iOS from selecting text or showing its callout while the button is held */
const noCallout = "touch-none select-none [-webkit-touch-callout:none] [-webkit-user-select:none]";

interface Item {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
}

/**
 * The one navigation button, under the right thumb. Tap flips between the two pages.
 * On the games page, hold also opens a menu: slide to an item and let go.
 */
const NavButton = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onGames = pathname === "/games";
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const timer = useRef<number>();
  const press = useRef<{ wasOpen: boolean; held: boolean } | null>(null);

  const other = onGames ? { label: "Tulemused", icon: Trophy, path: "/" } : { label: "Mängud", icon: Layers, path: "/games" };
  const flip = () => navigate(other.path);
  const spin = () => navigate("/games?spin=1", { replace: true });

  // no live blur on the button or veil: over a sliding page it costs frames
  // bottom to top
  const items: Item[] = [
    { id: "page", label: other.label, icon: other.icon, run: flip },
    { id: "spin", label: "Keeruta mängu", icon: Dices, run: spin },
    {
      id: "new",
      label: "Lisa mäng",
      icon: Plus,
      run: () => {
        holdKeyboard();
        navigate("/games?new=1");
      },
    },
  ];

  const close = () => {
    setOpen(false);
    setHovered(null);
  };
  const choose = (item: Item) => {
    close();
    item.run();
  };

  const itemAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-nav-item]")?.dataset.navItem ?? null;

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    try {
      // the finger may slide off the button, up to the menu
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // a pointer that is already gone cannot be captured; the press still counts
    }
    press.current = { wasOpen: open, held: false };
    window.clearTimeout(timer.current);
    if (onGames && !open) {
      timer.current = window.setTimeout(() => {
        if (press.current) press.current.held = true;
        setOpen(true);
        navigator.vibrate?.(10);
      }, HOLD_MS);
    }
  };
  const move = (event: PointerEvent) => {
    if (press.current && open) setHovered(itemAt(event.clientX, event.clientY));
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    window.clearTimeout(timer.current);
    const started = press.current;
    press.current = null;
    if (!started) return;

    const box = event.currentTarget.getBoundingClientRect();
    const onButton =
      event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;

    if (started.wasOpen || started.held) {
      const item = items.find((i) => i.id === itemAt(event.clientX, event.clientY));
      if (item) choose(item);
      // letting go on the button keeps the menu open, to tap an item instead
      else if (started.wasOpen || !onButton) close();
      else setHovered(null);
    } else if (onButton) {
      flip();
    }
  };
  const cancel = () => {
    window.clearTimeout(timer.current);
    press.current = null;
    close();
  };

  const Icon = open ? X : other.icon;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="veil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={close}
            className="fixed inset-0 z-[9998] touch-none bg-background/85"
          />
        )}
      </AnimatePresence>

      <div className={cn("safe-area-bottom pointer-events-none fixed bottom-0 right-0 z-[9999] pb-5 pr-4", noCallout)}>
        <div className="relative">
          <div className="absolute bottom-[76px] right-0 flex flex-col-reverse items-end gap-3">
            <AnimatePresence>
              {open &&
                items.map((item, i) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    data-nav-item={item.id}
                    initial={{ opacity: 0, y: 30, scale: 0.7 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 20, scale: 0.8, transition: { duration: 0.15 } }}
                    transition={{ ...pop, delay: i * 0.018 }}
                    onClick={() => choose(item)}
                    className="pointer-events-auto flex origin-right items-center gap-3 pr-1"
                  >
                    <span className={cn("whitespace-nowrap text-body font-semibold transition-transform", hovered === item.id && "-translate-x-1")}>
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        "flex h-14 w-14 items-center justify-center rounded-full transition-[transform,background-color]",
                        glass,
                        hovered === item.id && "scale-[1.14] bg-foreground/[0.14]",
                      )}
                    >
                      <item.icon className="h-6 w-6" />
                    </span>
                  </motion.button>
                ))}
            </AnimatePresence>
          </div>

          <motion.button
            type="button"
            aria-label={open ? "Sulge menüü" : other.label}
            aria-expanded={onGames ? open : undefined}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            // keyboard only: touches are handled above
            onClick={(event) => event.detail === 0 && (open ? close() : flip())}
            onContextMenu={(event) => event.preventDefault()}
            whileTap={{ scale: 0.92 }}
            className="pointer-events-auto relative flex h-[72px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-full bg-foreground text-background shadow-[0_10px_28px_-12px_rgba(60,35,15,0.6)]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={open ? "close" : other.label}
                initial={{ opacity: 0, scale: 0.6, rotate: -30 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0.6, rotate: 30 }}
                transition={{ duration: 0.13 }}
                className="pointer-events-none flex flex-col items-center gap-0.5"
              >
                <Icon className="h-6 w-6" />
                {!open && <span className="text-caption font-semibold leading-none tracking-tight">{other.label}</span>}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>
      </div>
    </>
  );
};

export default NavButton;
