import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { animate, AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Hand, Play, Square } from "lucide-react";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { endFreshLaunch, isFreshLaunch } from "@/lib/launch";
import { getSeason, sujefaBy, type Points } from "@/lib/season";
import { cn } from "@/lib/utils";

interface Props {
  games: Game[];
  /** current totals, highest first */
  standings: { name: string; score: number }[];
  sujefaResults: { player_name: string; created_at: string }[];
  season: number | null;
  onOpenPlayer: (playerName: string) => void;
}

const MONTHS = ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];
/** Where the score sits at least, so it never runs into the name. */
const MIN_NUMBER_AT = "54%";
/** Room kept free after the longest bar for the points bubble. */
const BUBBLE_SPACE = 52;
const BUBBLE_MS = 2600;

interface Frame {
  totals: Points;
  /** `null` for the start of the season */
  date: Date | null;
  gain: Points | null;
}

/** Pulls a position towards the nearest whole step, so the handle clicks from dot to dot. */
const anchor = (value: number) => {
  const nearest = Math.round(value);
  const off = (value - nearest) * 2; // -1 … 1, halfway between two dots at the ends
  return nearest + (Math.sign(off) * Math.abs(off) ** 2.5) / 2;
};

/** The season game night by game night: four bars that grow and overtake each other. */
const NightRace = ({ games, standings, sujefaResults, season, onOpenPlayer }: Props) => {
  const reducedMotion = useReducedMotion();
  const names = standings.map((s) => s.name);

  // The start of the season, then one frame per game night.
  const frames = useMemo<Frame[]>(() => {
    const { baseline, evenings } = getSeason(games, season, standings.map((s) => s.name));
    return [
      { totals: baseline, date: null, gain: null },
      ...evenings.map((e) => ({ totals: e.totals, date: e.date, gain: e.points })),
    ];
  }, [games, season, standings]);
  const rest = frames.length - 1;

  // A fractional step, so bars move with the finger.
  // opening the app plays the season through once, from the start
  const [launching] = useState(() => isFreshLaunch() && !reducedMotion);
  const autoplay = useRef(launching);
  const [position, setPosition] = useState(launching ? 0 : rest);
  const [playing, setPlaying] = useState(false);
  const positionRef = useRef(position);
  positionRef.current = position;
  const stopAnimation = useRef<() => void>();
  const run = useRef(0);

  const stop = () => {
    run.current += 1;
    stopAnimation.current?.();
    setPlaying(false);
  };

  const glide = (to: number, duration: number) =>
    new Promise<void>((resolve) => {
      stopAnimation.current?.();
      const controls = animate(positionRef.current, to, {
        duration: reducedMotion ? 0 : duration,
        ease: "easeInOut",
        onUpdate: setPosition,
        onComplete: resolve,
      });
      stopAnimation.current = () => controls.stop();
    });

  /** someone took over, so the opening replay is not to be started again */
  const takeOver = () => {
    autoplay.current = false;
    stop();
  };

  useEffect(() => {
    endFreshLaunch();
    stop();
    // fresh data may bring a new evening mid-replay, which starts it over
    if (autoplay.current && rest > 0) replay();
    else setPosition(rest);
    return () => {
      run.current += 1;
      stopAnimation.current?.();
    };
  }, [rest, season]);

  const replay = async () => {
    stop();
    const mine = run.current;
    const pause = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
    setPlaying(true);
    setPosition(0);
    positionRef.current = 0;
    await pause(500);
    for (let k = 1; k <= rest && run.current === mine; k++) {
      await glide(k, 0.6);
      positionRef.current = k;
      // long enough to read the night's points
      if (k < rest) await pause(900);
    }
    if (run.current !== mine) return;
    autoplay.current = false;
    setPlaying(false);
  };

  // --- the draggable month handle ---
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  // where the finger is heading: a quick tap lifts before the bars have moved
  const target = useRef(rest);
  const clamp = (value: number) => Math.min(rest, Math.max(0, value));
  const fromPointer = (event: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return clamp(((event.clientX - box.left) / box.width) * frames.length - 0.5);
  };
  const press = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    takeOver();
    setDragging(true);
    target.current = fromPointer(event);
    glide(Math.round(target.current), 0.14);
  };
  const move = (event: PointerEvent) => {
    if (!dragging) return;
    stopAnimation.current?.();
    target.current = fromPointer(event);
    setPosition(anchor(target.current));
  };
  const release = () => {
    if (!dragging) return;
    setDragging(false);
    glide(Math.round(target.current), 0.16);
  };
  const key = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    takeOver();
    glide(clamp(Math.round(positionRef.current) + step), 0.18);
  };

  const at = Math.min(position, rest);
  const low = Math.floor(at);
  const high = Math.min(low + 1, rest);
  const scores = names.map((n) => frames[low].totals[n] + (frames[high].totals[n] - frames[low].totals[n]) * (at - low));
  const scale = Math.max(1, ...standings.map((s) => s.score));
  const order = [...names].sort((a, b) => scores[names.indexOf(b)] - scores[names.indexOf(a)]);

  const shown = Math.round(at);
  const { date, gain, totals } = frames[shown];
  // the last stop counts every win, also one given after the last evening with points
  const sujefa = sujefaBy(sujefaResults, season, names, shown === rest ? undefined : date);
  const ranked = names.map((n) => totals[n]).sort((a, b) => b - a);
  const leader = names.find((n) => totals[n] === ranked[0]);
  const title = date ? `${date.getDate()}. ${MONTHS[date.getMonth()]}` : "Algus";
  const summary = [
    ranked[0] === 0 ? "veel punkte pole" : ranked[0] === ranked[1] ? "viik" : `${getDisplayName(leader!)} ${ranked[0] - ranked[1]} p ees`,
    date ? `õhtu ${shown}/${rest}` : "hooaja algus",
  ].join(" · ");

  // The night's points pop up next to each score, then get out of the way.
  const [bubbles, setBubbles] = useState(true);
  useEffect(() => {
    setBubbles(true);
    if (dragging) return;
    const timer = window.setTimeout(() => setBubbles(false), BUBBLE_MS);
    return () => window.clearTimeout(timer);
  }, [shown, dragging]);

  return (
    <div className="flex min-h-0 flex-1 flex-col px-2">
      <div className="flex shrink-0 items-center justify-between gap-3 px-3 pb-3 pt-1">
        <div className="min-w-0">
          <p className="truncate font-heading text-[26px] font-bold leading-[1.5]">{title}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {season === null && date && `${date.getFullYear()} · `}
            {summary}
          </p>
        </div>
        {rest > 0 && (
          <button
            type="button"
            onClick={playing ? () => (takeOver(), setPosition(rest)) : replay}
            aria-label={playing ? "Peata kordus" : "Mängi hooaeg uuesti"}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-transform active:scale-90"
          >
            {playing ? <Square className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
          </button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2.5">
        {order.map((name) => {
          const score = scores[names.indexOf(name)];
          const barEnd = `calc((100% - ${BUBBLE_SPACE}px) * ${score / scale})`;
          const numberAt = `max(${barEnd}, ${MIN_NUMBER_AT})`;
          return (
            <motion.button
              key={name}
              type="button"
              layout={reducedMotion ? false : "position"}
              transition={{ type: "spring", stiffness: 520, damping: 40 }}
              onClick={() => onOpenPlayer(name)}
              data-player={name}
              aria-label={`${getDisplayName(name)}, ${Math.round(score)} punkti`}
              className={cn("relative block min-h-[52px] w-full flex-1 overflow-hidden rounded-[30px] bg-foreground/[0.03] text-left", getPlayerTextColor(name))}
            >
              <span
                className="absolute inset-y-0 left-0 isolate min-w-[60px] overflow-hidden rounded-[30px] shadow-[inset_0_-5px_0_rgba(0,0,0,0.06)]"
                style={{ ...getPlayerGradientStyle(name), width: barEnd }}
              >
                <span aria-hidden className="absolute inset-0 opacity-40 mix-blend-overlay" style={grainStyle} />
              </span>
              <span className="absolute left-5 top-1/2 flex -translate-y-1/2 flex-col items-start">
                <span data-flight="title" className="font-heading text-[20px] font-bold leading-[1.4]">{getDisplayName(name)}</span>
                <span aria-label={`Sujefa: ${sujefa[name]}`} className="flex items-center gap-1 text-[13px] font-semibold tabular-nums opacity-80">
                  <Hand aria-hidden className="h-3.5 w-3.5" />
                  {sujefa[name]}
                </span>
              </span>
              <span
                data-flight="score"
                className="absolute top-1/2 -translate-x-full -translate-y-1/2 pr-4 font-score text-[54px] tabular-nums leading-none"
                style={{ left: numberAt }}
              >
                {Math.round(score)}
              </span>
              <span className="pointer-events-none absolute top-1/2 -translate-y-1/2" style={{ left: `calc(${numberAt} + 6px)` }}>
                <AnimatePresence>
                  {gain && bubbles && (
                    <motion.span
                      key={shown}
                      initial={reducedMotion ? false : { opacity: 0, scale: 0.4 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
                      transition={{ type: "spring", stiffness: 500, damping: 22 }}
                      className="absolute left-0 top-1/2 -mt-[15px] flex h-[30px] items-center whitespace-nowrap rounded-full px-2.5 text-[15px] font-bold text-white shadow-md"
                      style={{ background: `hsl(var(--p-${getPlayerSlot(name)}-main))` }}
                    >
                      +{gain[name]}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </motion.button>
          );
        })}
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Mänguõhtu"
        aria-valuemin={1}
        aria-valuemax={rest + 1}
        aria-valuenow={shown + 1}
        aria-valuetext={date ? `${title} ${date.getFullYear()}` : title}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={key}
        data-vaul-no-drag
        className="mt-3 h-14 shrink-0 cursor-grab touch-none select-none rounded-full bg-secondary px-3 active:cursor-grabbing"
      >
        <div ref={track} className="relative flex h-full">
          {frames.map((frame, i) => (
            <span key={frame.date?.getTime() ?? "start"} className="flex flex-1 items-center justify-center">
              <span className={cn("h-2 w-2 rounded-full transition-colors", i <= at ? "bg-foreground/60" : "bg-foreground/20")} />
            </span>
          ))}
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 h-8 w-8"
            style={{ left: `${((at + 0.5) / frames.length) * 100}%`, transform: "translate(-50%, -50%)" }}
          >
            <span
              className={cn(
                "block h-full w-full rounded-full border-[6px] border-card bg-foreground shadow-lg transition-transform",
                dragging && "scale-125",
              )}
            />
          </span>
        </div>
      </div>
    </div>
  );
};

export default NightRace;
