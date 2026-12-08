import { useRef, useState, type PointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { useGames } from "@/contexts/GamesContext";
import { useTimer } from "@/contexts/TimerContext";
import {
  useViewSettings,
  type GameSort,
  type StandingsView,
} from "@/contexts/ViewSettingsContext";
import { Icon, type IconName } from "@/lib/icons";
import { holdKeyboard } from "@/lib/keyboard";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

const HOLD_MS = 250;
const glass =
  "border border-black/[0.06] bg-card/[0.97] shadow-[0_10px_26px_-12px_rgba(60,35,15,0.6)]";
/** keeps iOS from selecting text or showing its callout while the button is held */
const noCallout =
  "touch-none select-none [-webkit-touch-callout:none] [-webkit-user-select:none]";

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

interface Action {
  id: string;
  label: string;
  icon: IconName;
  run: () => void;
}

/**
 * The one navigation button, under the right thumb. Tap flips between the two pages.
 * On the games page, hold also opens a menu: slide onto an action or a filter and let go.
 * Filters change the page live while the finger is on them; letting go on empty space puts them back.
 */
const NavButton = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { selectedSeason, setSelectedSeason } = useGames();
  const { view, setView, sortBy, roundsDirection, setSort } = useViewSettings();
  const { session } = useTimer();
  const onGames = pathname === "/games";
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const timer = useRef<number>();
  const press = useRef<{ wasOpen: boolean; held: boolean } | null>(null);
  /** what the filters were when the menu opened, for putting them back */
  const before = useRef({
    season: selectedSeason,
    view,
    sortBy,
    roundsDirection,
  });

  const season = selectedSeason?.toString() ?? "Kokku";
  // a running game takes the room beside the button, so the season chip steps aside
  const compact = !!session && session.phase !== "sujefa";

  const other = onGames
    ? { label: "Tulemused", icon: "Trophy" as const, path: "/" }
    : { label: "Mängud", icon: "Puzzle" as const, path: "/games" };
  const flip = () => navigate(other.path);

  // bottom to top, under the filters
  const items: Action[] = [
    {
      id: "spin",
      label: "Keeruta mängu",
      icon: "Dices",
      run: () => navigate("/games?spin=1", { replace: true }),
    },
    {
      id: "new",
      label: "Lisa mäng",
      icon: "Plus",
      run: () => {
        holdKeyboard();
        navigate("/games?new=1");
      },
    },
  ];

  const filters = [
    {
      key: "season",
      options: SEASONS,
      current: selectedSeason?.toString() ?? "all",
    },
    onGames
      ? { key: "sort", options: SORTS, current: sortBy }
      : { key: "view", options: VIEWS, current: view },
  ];

  const apply = (key: string, value: string) => {
    if (key === "season")
      setSelectedSeason(value === "all" ? null : parseInt(value));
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
  const choose = (item: Action) => {
    close();
    item.run();
  };

  const itemAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-nav-item]")
      ?.dataset.navItem ?? null;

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
      // the finger may slide off the button, up to the menu
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // a pointer that is already gone cannot be captured; the press still counts
    }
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
    const started = press.current;
    press.current = null;
    if (!started) return;

    const box = event.currentTarget.getBoundingClientRect();
    const onButton =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;

    if (started.wasOpen || started.held) {
      const id = itemAt(event.clientX, event.clientY);
      const action = items.find((i) => i.id === id);
      if (action) choose(action);
      else if (id?.includes(":"))
        close(); // the filters are already applied
      else if (onButton && started.held && !started.wasOpen)
        setHovered(null); // lifted on the button: menu stays for taps
      else {
        // let go on empty space: the live changes are taken back
        if (started.held) restore();
        close();
      }
    } else if (onButton) {
      flip();
    }
  };
  const cancel = () => {
    window.clearTimeout(timer.current);
    if (press.current?.held) restore();
    press.current = null;
    close();
  };

  // taps while the menu stays open
  const tapChip = (key: string, value: string) => {
    if (key === "sort" && value === "rounds" && sortBy === "rounds")
      setSort("rounds", roundsDirection === "desc" ? "asc" : "desc");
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
            className="fixed inset-0 z-[9998] touch-none bg-background/80"
          />
        )}
      </AnimatePresence>

      <div
        className={cn(
          "safe-area-bottom pointer-events-none fixed bottom-0 right-0 z-[9999] pb-5 pr-4",
          noCallout,
        )}
      >
        <div className="relative">
          <div className="absolute bottom-[72px] right-0 flex flex-col-reverse items-end gap-3">
            <AnimatePresence>
              {open && (
                <motion.div
                  key="filters"
                  initial={{ opacity: 0, y: 30, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: 20,
                    scale: 0.9,
                    transition: { duration: 0.15 },
                  }}
                  transition={{ ...spring.bouncy }}
                  className={cn(
                    "pointer-events-auto w-[min(300px,calc(100vw-32px))] origin-bottom-right space-y-1.5 rounded-[24px] p-2",
                    glass,
                  )}
                >
                  {filters.map((group) => (
                    <div
                      key={group.key}
                      role="group"
                      className="flex gap-0.5 rounded-full bg-foreground/[0.06] p-[3px]"
                    >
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
                              "flex h-9 flex-1 items-center justify-center rounded-full px-1.5 text-center text-body-sm font-semibold leading-tight text-foreground/60 transition-[transform,background-color,color,box-shadow]",
                              selected &&
                                "bg-white text-foreground shadow-[0_1px_4px_rgba(60,35,15,0.18)]",
                              hovered === id &&
                                "scale-[1.04] bg-foreground text-background shadow-none",
                            )}
                          >
                            {group.key === "sort" &&
                            option.value === "rounds" &&
                            sortBy === "rounds" &&
                            roundsDirection === "asc"
                              ? "Vähim"
                              : option.label}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </motion.div>
              )}
              {open &&
                items.map((item, i) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    data-nav-item={item.id}
                    initial={{ opacity: 0, y: 30, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{
                      opacity: 0,
                      y: 20,
                      scale: 0.85,
                      transition: { duration: 0.15 },
                    }}
                    transition={{ ...spring.bouncy, delay: 0.03 + i * 0.02 }}
                    onClick={() => choose(item)}
                    className="pointer-events-auto flex origin-right items-center gap-3 pr-0.5"
                  >
                    <span
                      className={cn(
                        "whitespace-nowrap text-body font-semibold transition-transform",
                        hovered === item.id && "-translate-x-1",
                      )}
                    >
                      {item.label}
                    </span>
                    <span
                      className={cn(
                        "flex h-14 w-14 items-center justify-center rounded-full transition-[transform,background-color,color]",
                        glass,
                        hovered === item.id &&
                          "scale-[1.14] bg-foreground text-background",
                      )}
                    >
                      <Icon name={item.icon} size={26} />
                    </span>
                  </motion.button>
                ))}
            </AnimatePresence>
          </div>

          <motion.button
            type="button"
            aria-label={
              open ? "Sulge menüü" : `${other.label}, hooaeg ${season}`
            }
            aria-expanded={open}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={cancel}
            // keyboard only: touches are handled above
            onClick={(event) => event.detail === 0 && (open ? close() : flip())}
            onContextMenu={(event) => event.preventDefault()}
            whileTap={{ scale: 0.94 }}
            className={cn(
              "pointer-events-auto relative flex h-[60px] items-center gap-2.5 rounded-[24px] pl-4 pr-2.5 text-foreground",
              compact && "pr-4",
              glass,
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={other.label}
                initial={{ opacity: 0, scale: 0.7, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.7, y: -6 }}
                transition={{ duration: 0.13 }}
                className="pointer-events-none flex items-center gap-2.5"
              >
                <Icon name={other.icon} size={26} />
                <span className="text-body font-bold leading-none">
                  {other.label}
                </span>
              </motion.span>
            </AnimatePresence>
            {!compact && (
              <span className="pointer-events-none rounded-[14px] bg-foreground/[0.07] px-2.5 py-1.5 text-caption font-bold leading-none tabular-nums">
                {season}
              </span>
            )}
          </motion.button>
        </div>
      </div>
    </>
  );
};

export default NavButton;
