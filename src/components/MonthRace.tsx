import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { Play, Square } from "lucide-react";
import type { Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { getSeason } from "@/lib/season";
import { cn } from "@/lib/utils";

interface Props {
  games: Game[];
  /** current totals, highest first */
  standings: { name: string; score: number }[];
  season: number | null;
  onOpenPlayer: (playerName: string) => void;
}

const MONTHS = ["Jaanuar", "Veebruar", "Märts", "Aprill", "Mai", "Juuni", "Juuli", "August", "September", "Oktoober", "November", "Detsember"];
const monthKey = (date: Date) => date.getFullYear() * 12 + date.getMonth();
/** How far along the row the score sits at least, so it never runs into the name. */
const MIN_NUMBER_AT = 51;

/** Pulls a position towards the nearest whole month, so the handle clicks from dot to dot. */
const anchor = (value: number) => {
  const nearest = Math.round(value);
  const off = (value - nearest) * 2; // -1 … 1, halfway between two dots at the ends
  return nearest + (Math.sign(off) * Math.abs(off) ** 2.5) / 2;
};

/** The season month by month: four bars that grow and overtake each other. */
const MonthRace = ({ games, standings, season, onOpenPlayer }: Props) => {
  const reducedMotion = useReducedMotion();
  const names = standings.map((s) => s.name);

  const { months, frames, evenings, rest, reach } = useMemo(() => {
    const names = standings.map((s) => s.name);
    const { baseline, evenings } = getSeason(games, season, names);
    const today = monthKey(new Date());
    const played = evenings.map((e) => monthKey(e.date));

    // A single year runs January to December; all seasons run from the first game night to the last.
    const first = season === null ? (played[0] ?? today) : season * 12;
    const last = season === null ? (played.at(-1) ?? today) : season * 12 + 11;
    const months = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    const reach = Math.max(0, Math.min(months.length - 1, today - first));
    const rest = played.length ? Math.max(0, months.indexOf(played[played.length - 1])) : reach;

    const final = Object.fromEntries(standings.map((s) => [s.name, s.score]));
    const frames = months.map((month, i) => {
      if (i >= rest) return final;
      return evenings.filter((e) => monthKey(e.date) <= month).at(-1)?.totals ?? baseline;
    });
    return { months, frames, evenings, rest, reach };
  }, [games, season, standings]);

  // A fractional month, so bars move with the finger.
  const [position, setPosition] = useState(rest);
  const [playing, setPlaying] = useState(false);
  const positionRef = useRef(position);
  positionRef.current = position;
  const stopAnimation = useRef<() => void>();

  const stop = () => {
    stopAnimation.current?.();
    setPlaying(false);
  };

  const glide = (to: number, duration: number, ease: "easeOut" | "linear", done?: () => void) => {
    stopAnimation.current?.();
    const controls = animate(positionRef.current, to, {
      duration: reducedMotion ? 0 : duration,
      ease,
      onUpdate: setPosition,
      onComplete: done,
    });
    stopAnimation.current = () => controls.stop();
  };

  useEffect(() => {
    stop();
    setPosition(rest);
    return () => stopAnimation.current?.();
  }, [rest, season]);

  const replay = () => {
    const from = Math.max(0, months.indexOf(evenings.length ? monthKey(evenings[0].date) : months[0]) - 1);
    setPosition(from);
    positionRef.current = from;
    setPlaying(true);
    glide(rest, (rest - from) * 0.65, "linear", () => setPlaying(false));
  };

  // --- the draggable month handle ---
  const track = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const clamp = (value: number) => Math.min(reach, Math.max(0, value));
  const fromPointer = (event: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return clamp(((event.clientX - box.left) / box.width) * months.length - 0.5);
  };
  const press = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    stop();
    setDragging(true);
    glide(Math.round(fromPointer(event)), 0.2, "easeOut");
  };
  const move = (event: PointerEvent) => {
    if (!dragging) return;
    stopAnimation.current?.();
    setPosition(anchor(fromPointer(event)));
  };
  const release = () => {
    if (!dragging) return;
    setDragging(false);
    glide(Math.round(positionRef.current), 0.25, "easeOut");
  };
  const key = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    stop();
    glide(clamp(Math.round(positionRef.current) + step), 0.3, "easeOut");
  };

  const at = Math.min(position, months.length - 1);
  const low = Math.floor(at);
  const high = Math.min(low + 1, months.length - 1);
  const scores = names.map((n) => frames[low][n] + (frames[high][n] - frames[low][n]) * (at - low));
  const scale = Math.max(1, ...standings.map((s) => s.score));
  const order = [...names].sort((a, b) => scores[names.indexOf(b)] - scores[names.indexOf(a)]);

  const shown = Math.round(at);
  const month = months[shown];
  const totals = frames[shown];
  const ranked = names.map((n) => totals[n]).sort((a, b) => b - a);
  const leader = names.find((n) => totals[n] === ranked[0]);
  const nights = evenings.filter((e) => monthKey(e.date) === month).length;
  const summary = [
    ranked[0] === 0 ? "veel punkte pole" : ranked[0] === ranked[1] ? "viik" : `${getDisplayName(leader!)} ${ranked[0] - ranked[1]} p ees`,
    nights === 0 ? "mänge polnud" : nights === 1 ? "1 õhtu" : `${nights} õhtut`,
  ].join(" · ");

  return (
    <div className="flex min-h-0 flex-1 flex-col px-2">
      <div className="flex shrink-0 items-center justify-between gap-3 px-3 pb-3 pt-1">
        <div className="min-w-0">
          <p className="font-heading text-[28px] font-bold leading-[1.4]">{MONTHS[month % 12]}</p>
          <p className="truncate text-[13px] text-muted-foreground">
            {season === null && `${Math.floor(month / 12)} · `}
            {summary}
          </p>
        </div>
        {evenings.length > 0 && (
          <button
            type="button"
            onClick={playing ? () => (stop(), setPosition(rest)) : replay}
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
          const width = (score / scale) * 100;
          return (
            <motion.button
              key={name}
              type="button"
              layout={reducedMotion ? false : "position"}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              onClick={() => onOpenPlayer(name)}
              aria-label={`${getDisplayName(name)}, ${Math.round(score)} punkti`}
              className={cn("relative block max-h-[100px] min-h-[52px] w-full flex-1 overflow-hidden rounded-[30px] bg-foreground/[0.03] text-left", getPlayerTextColor(name))}
            >
              <span
                className="absolute inset-y-0 left-0 isolate min-w-[60px] overflow-hidden rounded-[30px] shadow-[inset_0_-5px_0_rgba(0,0,0,0.06)]"
                style={{ ...getPlayerGradientStyle(name), width: `${width}%` }}
              >
                <span aria-hidden className="absolute inset-0 opacity-40 mix-blend-overlay" style={grainStyle} />
              </span>
              <span className="absolute left-5 top-1/2 -translate-y-1/2 font-heading text-[18px] font-bold">{getDisplayName(name)}</span>
              <span
                className="absolute top-1/2 -translate-x-full -translate-y-1/2 pr-5 font-score text-[46px] tabular-nums leading-none"
                style={{ left: `${Math.max(width, MIN_NUMBER_AT)}%` }}
              >
                {Math.round(score)}
              </span>
            </motion.button>
          );
        })}
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Kuu"
        aria-valuemin={1}
        aria-valuemax={reach + 1}
        aria-valuenow={shown + 1}
        aria-valuetext={`${MONTHS[month % 12]} ${Math.floor(month / 12)}`}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={key}
        data-vaul-no-drag
        className="mt-3 h-14 shrink-0 cursor-grab touch-none select-none rounded-full bg-secondary px-3 active:cursor-grabbing"
      >
        <div ref={track} className="relative flex h-full">
          {months.map((m, i) => (
            <span key={m} className="flex flex-1 items-center justify-center">
              <span
                className={cn(
                  "h-2 w-2 rounded-full transition-colors",
                  i > reach ? "bg-foreground/10" : i <= at ? "bg-foreground/60" : "bg-foreground/25",
                )}
              />
            </span>
          ))}
          <span
            aria-hidden
            className="pointer-events-none absolute top-1/2 h-8 w-8"
            style={{ left: `${((at + 0.5) / months.length) * 100}%`, transform: "translate(-50%, -50%)" }}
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

export default MonthRace;
