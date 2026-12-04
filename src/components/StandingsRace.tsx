import { useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useReducedMotion } from "motion/react";
import { Hand, Play, Square } from "lucide-react";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { getSeason, yearFraction, type Points } from "@/lib/season";
import { cn } from "@/lib/utils";

interface Props {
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
const LANE_GAP = 17;
const lane = (i: number) => {
  const inset = 8 + i * LANE_GAP;
  const w = 350 - inset * 2;
  const h = 188 - inset * 2;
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
const StandingsRace = ({ games, standings, sujefaStandings, season, onEditSujefa, onOpenPlayer }: Props) => {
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

  const glide = (to: number, duration: number) =>
    new Promise<void>((resolve) => {
      stopAnimation.current?.();
      const controls = animate(atRef.current, to, {
        duration: reducedMotion ? 0 : duration,
        ease: "easeInOut",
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
    const pause = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    setPlaying(true);
    setPosition(0);
    atRef.current = 0;
    await pause(500);
    for (let k = 1; k <= now && run.current === mine; k++) {
      await glide(k, 0.55);
      atRef.current = k;
      if (k < now) await pause(300);
    }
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

  // Keep the newest evening in view when there are more than fit.
  const timeline = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (timeline.current) timeline.current.scrollLeft = timeline.current.scrollWidth;
  }, [count]);

  const low = Math.floor(at);
  const high = Math.min(low + 1, now);
  const mix = at - low;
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

  const label =
    step === now
      ? season === null ? "Kõik hooajad" : `Hooaeg ${season}`
      : step === 0
        ? "Hooaja algus"
        : `${evenings[step - 1].date.getDate()}. ${MONTHS[evenings[step - 1].date.getMonth()]} · õhtu ${step}/${count}`;

  return (
    <div>
      <div
        className="relative isolate overflow-hidden px-2 pb-2 pt-2 transition-colors duration-300"
        style={leader ? getPlayerGradientStyle(leader) : { background: "hsl(var(--secondary))" }}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay" style={grainStyle} />
        <div className="flex h-9 items-center justify-between pl-3">
          <p className="text-[13px] font-semibold text-foreground/60">{label}</p>
          {count > 0 && (
            <button
              type="button"
              onClick={() => (playing ? (stop(), setPosition(null)) : replay())}
              aria-label={playing ? "Peata kordus" : "Mängi hooaeg uuesti"}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/70 text-foreground shadow-sm transition-transform active:scale-90"
            >
              {playing ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
            </button>
          )}
        </div>

        <svg viewBox="0 0 350 188" className="block w-full" role="img" aria-label="Hooaja võidusõit">
          {names.map((name, i) => {
            const { path, length } = lane(i);
            const share = bestNow > 0 ? (scores[i] / bestNow) * lapNow : 0;
            return (
              <g key={name}>
                <path d={path} fill="none" stroke="white" strokeOpacity={0.7} strokeWidth={13} />
                {share > 0 && (
                  <path
                    d={path}
                    fill="none"
                    stroke={playerColor(name)}
                    strokeWidth={13}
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
                <circle r={9.5} fill="white" stroke={playerColor(name)} strokeWidth={2.5} />
                <text y={3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={playerColor(name)}>
                  {getDisplayName(name).charAt(0)}
                </text>
              </g>
            );
          })}
          <text x={175} y={96} textAnchor="middle" fontSize={30} className="font-score" fill={leader ? playerColor(leader) : "hsl(var(--foreground))"}>
            {best === 0 ? "0" : leader ? `+${best - second}` : "="}
          </text>
          <text x={175} y={112} textAnchor="middle" fontSize={11} fontWeight={700} fill={leader ? playerColor(leader) : "hsl(var(--foreground))"}>
            {best === 0 ? "Start" : leader ? `${getDisplayName(leader)} ees` : "Viik"}
          </text>
        </svg>
      </div>

      {count > 0 && (
        <div className="flex gap-1 px-2 pt-2">
          <div aria-hidden className="shrink-0 pt-1">
            {names.map((name) => (
              <p key={name} className={cn("flex h-[19px] w-3 items-center justify-center text-[9px] font-bold", getPlayerTextColor(name))}>
                {getDisplayName(name).charAt(0)}
              </p>
            ))}
          </div>
          <div ref={timeline} className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]">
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
                    "min-w-[34px] flex-1 rounded-2xl py-1 transition-[background,opacity]",
                    active && "bg-foreground/[0.08]",
                    k + 1 > step && "opacity-30",
                  )}
                >
                  {names.map((name) => {
                    const points = evening.points[name];
                    const won = points > 0 && points === top;
                    const size = 11 + Math.min(points, 10) * 0.7;
                    return (
                      <span key={name} className="flex h-[19px] items-center justify-center">
                        <span
                          className="flex items-center justify-center rounded-full font-score text-[10px] leading-none"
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
                  <span className="mt-0.5 block text-[10px] font-bold leading-tight">{evening.date.getDate()}.</span>
                  <span className="block text-[9px] leading-tight text-muted-foreground">{MONTHS[evening.date.getMonth()]}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1.5 p-2">
        {order.map((name) => {
          const score = Math.round(scores[names.indexOf(name)]);
          const behind = score - Math.round(bestNow);
          const wins = sujefaStandings.find((s) => s.name === name)?.wins;
          return (
            <motion.div
              key={name}
              layout={reducedMotion ? false : "position"}
              transition={{ type: "spring", stiffness: 400, damping: 34 }}
              className={cn("relative flex h-[52px] items-center gap-2.5 rounded-2xl px-4", getPlayerTextColor(name))}
              style={getPlayerGradientStyle(name)}
            >
              <button type="button" aria-label={`${getDisplayName(name)}, ${score} punkti`} onClick={() => onOpenPlayer(name)} className="absolute inset-0 rounded-2xl" />
              <span className="pointer-events-none font-heading text-[17px] font-bold">{getDisplayName(name)}</span>
              {wins !== undefined && (
                <button
                  type="button"
                  onClick={() => onEditSujefa(name, wins)}
                  aria-label={`Sujefa: ${wins}`}
                  className="relative flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-xs font-semibold transition-transform active:scale-90"
                >
                  <Hand className="h-3.5 w-3.5" />
                  {wins}
                </button>
              )}
              <span className="pointer-events-none ml-auto text-xs font-medium tabular-nums opacity-75">{behind < 0 ? behind : ""}</span>
              <span className="pointer-events-none w-14 text-right font-score text-4xl tabular-nums leading-none">{score}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default StandingsRace;
