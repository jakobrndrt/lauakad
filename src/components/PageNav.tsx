import { useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { useGames } from "@/contexts/GamesContext";
import { useViewSettings, type GameSort, type StandingsView } from "@/contexts/ViewSettingsContext";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

const HOLD_MS = 250;
const glass = "border border-black/[0.06] bg-card/[0.97] shadow-[0_10px_26px_-12px_rgba(60,35,15,0.6)]";
/** keeps iOS from selecting text or showing its callout while the dots are held */
const noCallout = "touch-none select-none [-webkit-touch-callout:none] [-webkit-user-select:none]";

const SEASONS = [
  { value: "2025", label: "2025" },
  { value: "2026", label: "2026" },
  { value: "all", label: "Kokku" },
];
const VIEWS: { value: StandingsView; label: string }[] = [
  { value: "overall", label: "Üldseis" },
  { value: "race", label: "Võidusõit" },
];
const SORTS: { value: GameSort; label: string }[] = [
  { value: "rounds", label: "Mängitud" },
  { value: "winner", label: "Liider" },
  { value: "date", label: "Viimati" },
];

/**
 * The two dots under the pages say where you are; a tap flips the page (swiping does too).
 * Hold them and the filters open above: slide onto one and let go. The menu stays until you tap elsewhere.
 * Filters change the page live while the finger is on them; letting go on empty space takes the preview back.
 */
const PageNav = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { selectedSeason, setSelectedSeason } = useGames();
  const { view, setView, sortBy, roundsDirection, setSort } = useViewSettings();
  const onGames = pathname === "/games";
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pressed, setPressed] = useState(false);
  const timer = useRef<number>();
  const press = useRef<{ wasOpen: boolean; held: boolean } | null>(null);
  /** what the filters were when the menu opened, for putting the preview back */
  const before = useRef({ season: selectedSeason, view, sortBy, roundsDirection });

  const flip = () => navigate(onGames ? "/" : "/games");

  const filters = [
    { key: "season", options: SEASONS, current: selectedSeason?.toString() ?? "all" },
    onGames ? { key: "sort", options: SORTS, current: sortBy } : { key: "view", options: VIEWS, current: view },
  ];

  const apply = (key: string, value: string) => {
    if (key === "season") setSelectedSeason(value === "all" ? null : parseInt(value));
    else if (key === "view") setView(value as StandingsView);
    else setSort(value as GameSort, "desc");
  };
  const restore = () => {
    setSelectedSeason(before.current.season);
    setView(before.current.view);
    setSort(before.current.sortBy, before.current.roundsDirection);
  };

  const openMenu = () => {
    before.current = { season: selectedSeason, view, sortBy, roundsDirection };
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setHovered(null);
  };

  const itemAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-nav-item]")?.dataset.navItem ?? null;

  const hover = (id: string | null) => {
    if (id === hovered) return;
    setHovered(id);
    if (id?.includes(":")) {
      const [key, value] = id.split(":");
      apply(key, value);
    }
  };

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    try {
      // the finger may slide off the dots, up to the menu
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // a pointer that is already gone cannot be captured; the press still counts
    }
    setPressed(true);
    press.current = { wasOpen: open, held: false };
    window.clearTimeout(timer.current);
    if (!open) {
      timer.current = window.setTimeout(() => {
        if (press.current) press.current.held = true;
        openMenu();
        navigator.vibrate?.(10);
      }, HOLD_MS);
    }
  };
  const move = (event: PointerEvent) => {
    if (!press.current || !open) return;
    const id = itemAt(event.clientX, event.clientY);
    if (id !== hovered) navigator.vibrate?.(6);
    hover(id);
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    window.clearTimeout(timer.current);
    setPressed(false);
    const started = press.current;
    press.current = null;
    if (!started) return;

    const box = event.currentTarget.getBoundingClientRect();
    const onDots = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;

    if (started.held) {
      // the menu stays open; a chip let go on keeps its change, empty space takes the preview back
      if (!itemAt(event.clientX, event.clientY)) restore();
      setHovered(null);
    } else if (started.wasOpen) {
      close();
    } else if (onDots) {
      flip();
    }
  };
  const cancel = () => {
    window.clearTimeout(timer.current);
    setPressed(false);
    if (press.current?.held) restore();
    press.current = null;
    close();
  };

  // taps while the menu stays open
  const tapChip = (key: string, value: string) => {
    if (key === "sort" && value === "rounds" && sortBy === "rounds") setSort("rounds", roundsDirection === "desc" ? "asc" : "desc");
    else apply(key, value);
  };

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
            className="fixed inset-0 z-[9998] touch-none bg-background/60"
          />
        )}
      </AnimatePresence>

      <div className={cn("safe-area-bottom pointer-events-none fixed inset-x-0 bottom-0 z-[9999] flex justify-center pb-1.5", noCallout)}>
        <div className="relative">
          <AnimatePresence>
            {open && (
              <motion.div
                key="filters"
                style={{ x: "-50%" }}
                initial={{ opacity: 0, y: 24, scale: 0.88 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 14, scale: 0.92, transition: { duration: 0.15 } }}
                transition={{ ...spring.bouncy }}
                className={cn(
                  "pointer-events-auto absolute bottom-[58px] left-1/2 w-max max-w-[calc(100vw-24px)] space-y-1.5 rounded-[24px] p-2",
                  glass,
                )}
              >
                {filters.map((group) => (
                  <div key={group.key} role="group" className="flex gap-0.5 rounded-full bg-foreground/[0.06] p-[3px]">
                    {group.options.map((option) => {
                      const id = `${group.key}:${option.value}`;
                      const selected = group.current === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          data-nav-item={id}
                          aria-pressed={selected}
                          onClick={() => tapChip(group.key, option.value)}
                          className={cn(
                            "flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-center text-body-sm font-semibold leading-tight text-foreground/60 transition-[transform,background-color,color,box-shadow]",
                            selected && "bg-white text-foreground shadow-[0_1px_4px_rgba(60,35,15,0.18)]",
                            hovered === id && "scale-[1.04] bg-foreground text-background shadow-none",
                          )}
                        >
                          {group.key === "sort" && option.value === "rounds" && sortBy === "rounds" && roundsDirection === "asc"
                            ? "Vähim"
                            : option.label}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            aria-label={open ? "Sulge menüü" : "Vaheta leht, hoia all filtrite jaoks"}
            aria-expanded={open}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            // keyboard only: touches are handled above
            onClick={(event) => event.detail === 0 && (open ? close() : flip())}
            onContextMenu={(event) => event.preventDefault()}
            className="pointer-events-auto flex h-[54px] w-[76px] items-center justify-center"
          >
            <span data-launch-target className="pointer-events-none flex items-center gap-1.5">
              {[false, true].map((games) => (
                <span
                  key={String(games)}
                  className={cn(
                    "h-1.5 rounded-full transition-[width,background-color,transform] duration-500 [transition-timing-function:cubic-bezier(0.2,0.9,0.2,1)]",
                    games === onGames ? "w-5 bg-foreground" : "w-1.5 bg-foreground/25",
                    pressed && "scale-150",
                  )}
                />
              ))}
            </span>
          </button>
        </div>
      </div>
    </>
  );
};

export default PageNav;
