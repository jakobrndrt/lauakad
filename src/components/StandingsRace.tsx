import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { Hand, Play, Square } from "lucide-react";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { getSeason, yearFraction, type Points } from "@/lib/season";
import { cn } from "@/lib/utils";

export type StandingsView = "race" | "overall";

interface Props {
  view: StandingsView;
  onViewChange: (view: StandingsView) => void;
  games: Game[];
  /** current totals, highest first */
  standings: { name: string; score: number }[];
  sujefaStandings: { name: string; wins: number }[];
  season: number | null;
  onEditSujefa: (playerName: string, wins: number) => void;
  onOpenPlayer: (playerName: string) => void;
}

const MONTHS = ["jaan", "veebr", "märts", "apr", "mai", "juuni", "juuli", "aug", "sept", "okt", "nov", "dets"];

const playerColor = (name: string, alpha = 1) => `hsl(var(--p-${getPlayerSlot(name)}-main) / ${alpha})`;

// A lane is a running track seen from above, run clockwise from the middle of the bottom straight.
const LANE_GAP = 20;
const HEIGHT = 232;
const lane = (i: number) => {
  const inset = 14 + i * LANE_GAP;
  const w = 350 - inset * 2;
  const h = HEIGHT - inset * 2;
  const r = h / 2;
  const straight = w - h;
  const length = 2 * straight + 2 * Math.PI * r;
  const cx = 175;
  const bottom = inset + h;
  const path = `M ${cx} ${bottom} H ${inset + r} A ${r} ${r} 0 0 1 ${inset + r} ${inset} H ${inset + w - r} A ${r} ${r} 0 0 1 ${inset + w - r} ${bottom} Z`;

  const pointAt = (distance: number) => {
    let d = distance % length;
    const half = straight / 2;
    const arc = Math.PI * r;
    if (d <= half) return { x: cx - d, y: bottom };
    d -= half;
    if (d <= arc) {
      const a = d / r;
      return { x: inset + r - r * Math.sin(a), y: inset + r + r * Math.cos(a) };
    }
    d -= arc;
    if (d <= straight) return { x: inset + r + d, y: inset };
    d -= straight;
    if (d <= arc) {
      const a = d / r;
      return { x: inset + w - r + r * Math.sin(a), y: inset + r - r * Math.cos(a) };
    }
    d -= arc;
    return { x: inset + w - r - d, y: bottom };
  };

  return { path, length, pointAt };
};

/**
 * The season as a race. For a single year a full lap is 31 December: the leader is as
 * far round the track as the year has got, and the others keep their share of that.
 */
const StandingsRace = ({ view, onViewChange, games, standings, sujefaStandings, season, onEditSujefa, onOpenPlayer }: Props) => {
  const names = standings.map((s) => s.name);
  const { baseline, evenings } = useMemo(
    () => getSeason(games, season, standings.map((s) => s.name)),
    [games, season, standings],
  );

  // Frames: the start, one per evening, and "now".
  const count = evenings.length;
  const finalTotals: Points = Object.fromEntries(standings.map((s) => [s.name, s.score]));
  const finalBest = Math.max(1, ...standings.map((s) => s.score));
  const lap = (totals: Points, date: Date | null) => {
    if (season === null) return Math.max(0, ...Object.values(totals)) / finalBest;
    return date ? yearFraction(date, season) : 0;
  };
  const hasBaseline = Object.values(baseline).some((v) => v > 0);
  const frames = [
    { totals: baseline, lap: lap(baseline, hasBaseline ? new Date(2025, 9, 12) : null) },
    ...evenings.map((e) => ({ totals: e.totals, lap: lap(e.totals, e.date) })),
    { totals: finalTotals, lap: lap(finalTotals, new Date()) },
  ];
  const now = frames.length - 1;

  // `null` means resting on the current standings.
  const [position, setPosition] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const at = Math.min(position ?? now, now);
  const atRef = useRef(at);
  atRef.current = at;
  const run = useRef(0);
  const stopAnimation = useRef<() => void>();
  const reducedMotion = useReducedMotion();

  const glide = (to: number, duration: number, ease: "easeInOut" | "linear" = "easeInOut") =>
    new Promise<void>((resolve) => {
      stopAnimation.current?.();
      const controls = animate(atRef.current, to, {
        duration: reducedMotion ? 0 : duration,
        ease,
        onUpdate: setPosition,
        onComplete: () => {
          setPosition(to === now ? null : to);
          resolve();
        },
      });
      stopAnimation.current = () => controls.stop();
    });

  const stop = () => {
    run.current += 1;
    stopAnimation.current?.();
    setPlaying(false);
  };

  const replay = async () => {
    stop();
    const mine = run.current;
    setPlaying(true);
    setPosition(0);
    atRef.current = 0;
    await new Promise((r) => window.setTimeout(r, 400));
    if (run.current !== mine) return;
    await glide(now, now * 0.7, "linear");
    if (run.current === mine) setPlaying(false);
  };

  const show = (frame: number) => {
    stop();
    glide(frame, 0.6);
  };

  useEffect(
    () => () => {
      run.current += 1;
      stopAnimation.current?.();
    },
    [],
  );

  const low = Math.floor(at);
  const high = Math.min(low + 1, now);
  const part = at - low;
  const mix = part + (part * part * (3 - 2 * part) - part) * 0.7;
  const between = (a: number, b: number) => a + (b - a) * mix;
  const scores = names.map((n) => between(frames[low].totals[n], frames[high].totals[n]));
  const lapNow = between(frames[low].lap, frames[high].lap);
  const bestNow = Math.max(...scores);

  const step = Math.round(at);
  const settled = frames[step].totals;
  const best = Math.max(...names.map((n) => settled[n]));
  const leaders = names.filter((n) => settled[n] === best);
  const leader = best > 0 && leaders.length === 1 ? leaders[0] : null;
  const second = [...names.map((n) => settled[n])].sort((a, b) => b - a)[1] ?? 0;
  const order = [...names].sort((a, b) => scores[names.indexOf(b)] - scores[names.indexOf(a)]);

  // Keep the evening being shown in view; resting, that is the newest one.
  const timeline = useRef<HTMLDivElement>(null);
  const activeColumn = step === now ? count - 1 : step - 1;
  const placed = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const box = timeline.current;
    const column = box?.children[Math.max(0, activeColumn)] as HTMLElement | undefined;
    if (!box || !column) return;
    const left = column.offsetLeft - (box.clientWidth - column.offsetWidth) / 2;
    box.scrollTo({ left, behavior: reducedMotion || placed.current !== box ? "auto" : "smooth" });
    placed.current = box;
  }, [activeColumn, view, count, reducedMotion]);

  const switchView = (next: StandingsView) => {
    stop();
    setPosition(null);
    onViewChange(next);
  };

  const enter = {
    initial: reducedMotion ? false : ({ opacity: 0, y: 8 } as const),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.28, ease: "easeOut" as const },
  };

  return (
    <div>
      <div className="p-2">
        <div role="tablist" className="flex rounded-full bg-secondary p-1">
          {(
            [
              ["race", "Võidusõit"],
              ["overall", "Üldseis"],
            ] as const
          ).map(([key, title]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={view === key}
              onClick={() => switchView(key)}
              className={cn(
                "relative h-10 flex-1 rounded-full text-[15px] font-semibold transition-colors duration-300",
                view === key ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {view === key && (
                <motion.span
                  layoutId="standings-view"
                  transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-card shadow-sm"
                />
              )}
              <span className="relative">{title}</span>
            </button>
          ))}
        </div>
      </div>

      {view === "race" && (
        <motion.div {...enter}>
          <div className="relative isolate overflow-hidden bg-secondary px-1 py-3">
            {names.map((name) => (
              <div
                key={name}
                aria-hidden
                className={cn("absolute inset-0 -z-10 transition-opacity duration-700", leader === name ? "opacity-100" : "opacity-0")}
                style={getPlayerGradientStyle(name)}
              />
            ))}
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay" style={grainStyle} />
            {count > 0 && (
              <button
                type="button"
                onClick={() => (playing ? (stop(), setPosition(null)) : replay())}
                aria-label={playing ? "Peata kordus" : "Mängi hooaeg uuesti"}
                className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/80 text-foreground shadow-sm transition-transform active:scale-90"
              >
                {playing ? <Square className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
              </button>
            )}

            <svg viewBox={`0 0 350 ${HEIGHT}`} className="block w-full" role="img" aria-label="Hooaja võidusõit">
              {names.map((name, i) => {
                const { path, length } = lane(i);
                const share = bestNow > 0 ? (scores[i] / bestNow) * lapNow : 0;
                return (
                  <g key={name}>
                    <path d={path} fill="none" stroke="white" strokeOpacity={0.7} strokeWidth={16} />
                    {share > 0 && (
                      <path
                        d={path}
                        fill="none"
                        stroke={playerColor(name)}
                        strokeWidth={16}
                        strokeLinecap="round"
                        strokeDasharray={`${share * length} ${length}`}
                        opacity={0.92}
                      />
                    )}
                  </g>
                );
              })}
              {/* runners go on top of every lane */}
              {names.map((name, i) => {
                const { length, pointAt } = lane(i);
                const share = bestNow > 0 ? (scores[i] / bestNow) * lapNow : 0;
                const { x, y } = pointAt(share * length);
                return (
                  <g key={name} transform={`translate(${x} ${y})`}>
                    <circle r={11.5} fill="white" stroke={playerColor(name)} strokeWidth={3} />
                    <text y={4.5} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={playerColor(name)}>
                      {getDisplayName(name).charAt(0)}
                    </text>
                  </g>
                );
              })}
              <text x={175} y={119} textAnchor="middle" fontSize={40} className="font-score" fill={leader ? playerColor(leader) : "hsl(var(--foreground))"}>
                {best === 0 ? "0" : leader ? `+${best - second}` : "="}
              </text>
              <text x={175} y={139} textAnchor="middle" fontSize={14} fontWeight={700} fill={leader ? playerColor(leader) : "hsl(var(--foreground))"}>
                {best === 0 ? "Start" : leader ? `${getDisplayName(leader)} ees` : "Viik"}
              </text>
            </svg>
          </div>

          {count > 0 && (
              <div ref={timeline} className="relative flex overflow-x-auto px-2 pt-3 [scrollbar-width:none]">
                {evenings.map((evening, k) => {
                  const top = Math.max(...names.map((n) => evening.points[n]));
                  const active = step === k + 1 || (step === now && k === count - 1);
                  return (
                    <button
                      key={evening.date.getTime()}
                      type="button"
                      onClick={() => show(k === count - 1 ? now : k + 1)}
                      aria-pressed={active}
                      aria-label={`${evening.date.getDate()}. ${MONTHS[evening.date.getMonth()]}: ${names.map((n) => `${getDisplayName(n)} ${evening.points[n]}`).join(", ")}`}
                      className={cn(
                        "min-w-[52px] flex-1 rounded-2xl py-1.5 transition-[background,opacity]",
                        active && "bg-foreground/[0.08]",
                        k + 1 > step && "opacity-30",
                      )}
                    >
                      {names.map((name) => {
                        const points = evening.points[name];
                        const won = points > 0 && points === top;
                        const size = 24 + Math.min(points, 10) * 0.6;
                        return (
                          <span key={name} className="flex h-8 items-center justify-center">
                            <span
                              className="flex items-center justify-center rounded-full font-score text-[14px] leading-none"
                              style={{
                                width: size,
                                height: size,
                                background: playerColor(name, won ? 1 : 0.2),
                                color: won ? "white" : playerColor(name),
                              }}
                            >
                              {points}
                            </span>
                          </span>
                        );
                      })}
                      <span className="mt-1 block text-sm font-bold leading-tight">{evening.date.getDate()}.</span>
                      <span className="block text-xs leading-tight text-muted-foreground">{MONTHS[evening.date.getMonth()]}</span>
                    </button>
                  );
                })}
              </div>
          )}

          <div className="grid grid-cols-4 gap-1.5 p-2 pt-3">
            {order.map((name) => {
              const score = Math.round(scores[names.indexOf(name)]);
              return (
                <motion.button
                  key={name}
                  type="button"
                  layout={reducedMotion ? false : "position"}
                  transition={{ type: "spring", stiffness: 400, damping: 34 }}
                  onClick={() => onOpenPlayer(name)}
                  aria-label={`${getDisplayName(name)}, ${score} punkti`}
                  className={cn("rounded-2xl px-1 py-2.5 text-center", getPlayerTextColor(name))}
                  style={getPlayerGradientStyle(name)}
                >
                  <span className="block font-score text-[34px] tabular-nums leading-none">{score}</span>
                  <span className="mt-1 block truncate font-heading text-sm font-bold">{getDisplayName(name)}</span>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      )}

      {view === "overall" && (
        <motion.div {...enter} className="space-y-2.5 px-2 pb-2">
          {standings.map(({ name, score }) => {
            const behind = (standings[0]?.score ?? 0) - score;
            const second = standings[1]?.score ?? 0;
            const wins = sujefaStandings.find((s) => s.name === name)?.wins;
            return (
              <div
                key={name}
                className={cn("relative isolate flex h-28 items-center overflow-hidden rounded-[28px] px-5", getPlayerTextColor(name))}
                style={getPlayerGradientStyle(name)}
              >
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay" style={grainStyle} />
                <button type="button" aria-label={`${getDisplayName(name)}, ${score} punkti`} onClick={() => onOpenPlayer(name)} className="absolute inset-0 rounded-[28px]" />
                <div className="pointer-events-none">
                  <p className="font-heading text-[26px] font-bold leading-tight">{getDisplayName(name)}</p>
                  <p className="text-sm font-medium">
                    {behind > 0 ? `${behind} p liidrist maas` : score > second ? `${score - second} p ees` : "viigis"}
                  </p>
                  {wins !== undefined && (
                    <button
                      type="button"
                      onClick={() => onEditSujefa(name, wins)}
                      aria-label={`Sujefa: ${wins}`}
                      className="pointer-events-auto relative mt-1.5 flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-sm font-semibold transition-transform active:scale-90"
                    >
                      <Hand className="h-4 w-4" />
                      {wins}
                    </button>
                  )}
                </div>
                <span className="pointer-events-none ml-auto font-score text-[64px] tabular-nums leading-none">{score}</span>
              </div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
};

export default StandingsRace;
