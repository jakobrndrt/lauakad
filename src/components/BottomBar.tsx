import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { animate, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { useGames } from "@/contexts/GamesContext";
import { useGroup } from "@/contexts/GroupContext";
import { useViewSettings, type GameSort, type StandingsView } from "@/contexts/ViewSettingsContext";
import { holdKeyboard } from "@/lib/keyboard";
import { Dices, Layers, Trophy } from "@/lib/icons";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Measures, in points (taken from Apple Maps): the bar rests as a capsule 28 from the edges and grows into a
 * sheet 8 from the edges. Every outer radius is the inner radius plus the padding (26 + 14 = 40, 26 + 16 = 42).
 */
const ROW = 52;
const PAD = { rest: 14, open: 16 };
const INSET = { rest: 28, open: 8 };
const RADIUS = { rest: ROW / 2 + PAD.rest, open: ROW / 2 + PAD.open };
const REST_HEIGHT = PAD.rest * 2 + ROW;
const GRAB = { rest: 51, open: 57 };
const PAGES = [
  { path: "/", label: "Üldseis", Icon: Trophy },
  { path: "/games", label: "Mängud", Icon: Layers },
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

interface Option<T> {
  value: T;
  label: string;
}

/** One kind of control for every choice in the bar: a segmented switch with a glass thumb that slides. */
const Segmented = <T extends string | number | null>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) => {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div data-st>
      <h3 className="mb-2.5 text-[18px] font-extrabold leading-tight tracking-tight">{title}</h3>
      <div role="radiogroup" aria-label={title} className="lg-seg relative grid h-[50px] rounded-full p-[3px]" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        <span
          aria-hidden
          className="lg-thumb absolute inset-y-[3px] left-[3px] rounded-full"
          style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
        />
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative rounded-full text-[16px] font-bold transition-colors duration-200",
              option.value === value ? "text-foreground" : "text-foreground/60",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
};

const Action = ({ label, tone, onClick, children }: { label: string; tone: "coral" | "blue"; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="tap-button flex flex-1 flex-col items-center gap-1.5">
    <span
      className={cn(
        "lg-action flex h-[68px] w-[68px] items-center justify-center rounded-full text-white",
        tone === "coral" ? "bg-gradient-to-b from-[#ff9460] to-[#ff7a45]" : "bg-gradient-to-b from-[#4f8be8] to-[#1c62cf]",
      )}
    >
      {children}
    </span>
    <span className="text-[15px] font-bold leading-tight">{label}</span>
  </button>
);

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

/**
 * The only navigation: a floating liquid-glass capsule with the two pages. Drag it up (or tap the grabber)
 * and the same glass grows into a sheet with the actions and the sorting. It follows the finger and settles
 * on the app's sheet spring.
 */
const BottomBar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { canEdit } = useGroup();
  const { selectedSeason, setSelectedSeason } = useGames();
  const { view, setView, sortBy, roundsDirection, chooseSort } = useViewSettings();
  const reduced = useReducedMotion();
  const onGames = pathname === "/games";

  const p = useMotionValue(0);
  const [expanded, setExpanded] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const grabber = useRef<HTMLSpanElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const openHeight = useRef(420);
  const anim = useRef<AnimationPlaybackControls>();
  const drag = useRef<{ y: number; p0: number; moved: boolean; id: number; zone: boolean; v: number; lastY: number; lastT: number } | null>(null);
  const swallowClick = useRef(false);

  const paint = useCallback(() => {
    const el = dock.current;
    if (!el || !inner.current || !grabber.current || !veil.current) return;
    const raw = p.get();
    const q = clamp(raw);
    const lerp = (a: number, b: number) => a + (b - a) * q;
    el.style.height = `${REST_HEIGHT + (openHeight.current - REST_HEIGHT) * raw}px`;
    el.style.left = el.style.right = `${lerp(INSET.rest, INSET.open)}px`;
    el.style.borderRadius = `${lerp(RADIUS.rest, RADIUS.open)}px`;
    inner.current.style.padding = `${lerp(PAD.rest, PAD.open)}px`;
    grabber.current.style.width = `${lerp(GRAB.rest, GRAB.open)}px`;
    veil.current.style.opacity = String(q);
    // the rows rise one after another as the sheet opens
    more.current?.querySelectorAll<HTMLElement>("[data-st]").forEach((node, i) => {
      const o = clamp((raw - 0.08 - i * 0.12) / 0.4);
      node.style.opacity = String(o);
      node.style.transform = reduced ? "" : `translateY(${(1 - o) * 22}px)`;
    });
  }, [p, reduced]);

  // the open height follows the content (it differs per page)
  useLayoutEffect(() => {
    const node = more.current;
    if (!node) return;
    const measure = () => {
      openHeight.current = PAD.open * 2 + ROW + node.offsetHeight;
      paint();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [paint, onGames, canEdit]);

  useEffect(() => p.on("change", paint), [p, paint]);

  const settle = useCallback(
    (target: 0 | 1, velocity = 0) => {
      anim.current?.stop();
      setExpanded(target === 1);
      anim.current = animate(p, target, reduced ? { duration: 0 } : { ...spring.sheet, velocity });
    },
    [p, reduced],
  );

  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && settle(0);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, settle]);

  const range = () => openHeight.current - REST_HEIGHT;

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    anim.current?.stop();
    const top = dock.current?.getBoundingClientRect().top ?? 0;
    drag.current = { y: event.clientY, p0: p.get(), moved: false, id: event.pointerId, zone: event.clientY - top < 26, v: 0, lastY: event.clientY, lastT: performance.now() };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    const dy = event.clientY - g.y;
    if (!g.moved && Math.abs(dy) > 5) {
      g.moved = true;
      try {
        event.currentTarget.setPointerCapture(g.id);
      } catch {
        // the pointer is already gone
      }
    }
    if (!g.moved) return;
    p.set(clamp(g.p0 - dy / range(), -0.03, 1.05));
    const now = performance.now();
    const dt = (now - g.lastT) / 1000;
    if (dt > 0) g.v = g.v * 0.6 + (-(event.clientY - g.lastY) / range() / dt) * 0.4;
    g.lastY = event.clientY;
    g.lastT = now;
  };
  const up = () => {
    const g = drag.current;
    drag.current = null;
    if (!g) return;
    if (g.moved) {
      swallowClick.current = true;
      window.setTimeout(() => (swallowClick.current = false), 0);
      settle(p.get() + g.v * 0.12 > 0.5 ? 1 : 0, g.v);
    } else if (g.zone) {
      settle(p.get() > 0.5 ? 0 : 1);
    }
  };

  const choosePage = (path: string) => {
    if (path !== pathname) navigate(path);
  };
  const add = () => {
    holdKeyboard();
    settle(0);
    navigate("/games?new=1");
  };
  const spin = () => {
    settle(0);
    navigate("/games?spin=1", { replace: true });
  };

  const thisYear = new Date().getFullYear();
  const seasons: Option<number | null>[] = [
    { value: thisYear - 1, label: String(thisYear - 1) },
    { value: thisYear, label: String(thisYear) },
    { value: null, label: "Kokku" },
  ];
  const sorts = SORTS.map((o) => (o.value === "rounds" && sortBy === "rounds" && roundsDirection === "asc" ? { ...o, label: "Vähim" } : o));
  const changed = selectedSeason !== thisYear || view !== "overall" || sortBy !== "rounds" || roundsDirection !== "desc";

  return (
    <>
      <div
        ref={veil}
        aria-hidden
        onClick={() => settle(0)}
        className={cn("fixed inset-0 z-[9998] bg-foreground/[0.34]", expanded ? "pointer-events-auto" : "pointer-events-none")}
        style={{ opacity: 0 }}
      />
      <div
        ref={dock}
        data-no-swipe
        data-open={expanded || undefined}
        role="group"
        aria-label="Menüü"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onClickCapture={(event) => {
          if (swallowClick.current) {
            event.stopPropagation();
            event.preventDefault();
          }
        }}
        className="lg-dock lg-glass fixed z-[9999] touch-none select-none overflow-hidden [-webkit-touch-callout:none]"
        style={{ left: INSET.rest, right: INSET.rest, bottom: "var(--bar-bottom)", height: REST_HEIGHT, borderRadius: RADIUS.rest }}
      >
        <div ref={inner} className="relative" style={{ padding: PAD.rest }}>
          <button
            type="button"
            aria-label={expanded ? "Sulge menüü" : "Ava menüü"}
            aria-expanded={expanded}
            // keyboard only: touches are handled by the drag above
            onClick={(event) => event.detail === 0 && settle(expanded ? 0 : 1)}
            className="absolute inset-x-0 top-0 flex h-[14px] justify-center"
          >
            <span ref={grabber} className="mt-1 block h-1 rounded-full bg-foreground/[0.28]" style={{ width: GRAB.rest }} />
            {changed && <span aria-hidden className="lg-dot absolute left-[calc(50%+36px)] top-[3px] h-1.5 w-1.5 rounded-full bg-[#ff7a45]" />}
          </button>

          <div role="tablist" aria-label="Lehed" className="lg-seg relative grid grid-cols-2 rounded-full p-[3px]" style={{ height: ROW }}>
            <span aria-hidden className="bar-thumb absolute inset-y-[3px] left-[3px] w-[calc((100%-6px)/2)]" style={{ transform: `translateX(calc(var(--p, ${onGames ? 1 : 0}) * 100%))` }}>
              <span data-launch-target className="lg-thumb absolute inset-0 rounded-full" />
            </span>
            {PAGES.map(({ path, label, Icon }) => {
              const current = path === pathname;
              return (
                <button
                  key={path}
                  type="button"
                  role="tab"
                  aria-selected={current}
                  onClick={() => choosePage(path)}
                  className={cn(
                    "relative flex items-center justify-center gap-2 rounded-full text-[16px] font-bold transition-colors duration-200",
                    current ? "text-foreground" : "text-foreground/60",
                  )}
                >
                  <Icon size={22} />
                  {label}
                </button>
              );
            })}
          </div>

          <div ref={more} className="pt-[22px]" {...(!expanded && { inert: "", "aria-hidden": true })}>
            <div data-st className="mb-[22px] flex gap-2.5">
              {canEdit && (
                <Action label="Lisa uus mäng" tone="coral" onClick={add}>
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" className="lg-plus">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </Action>
              )}
              <Action label="Keeruta mängu" tone="blue" onClick={spin}>
                <Dices size={32} className="lg-dice [&_.duo]:fill-white/70" />
              </Action>
            </div>
            <div className="flex flex-col gap-[22px]">
              {onGames ? (
                <Segmented title="Järjesta" options={sorts} value={sortBy} onChange={(value) => chooseSort(value)} />
              ) : (
                <Segmented title="Vaade" options={VIEWS} value={view} onChange={setView} />
              )}
              <Segmented title="Hooaeg" options={seasons} value={selectedSeason} onChange={setSelectedSeason} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default BottomBar;
