import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toPng } from "html-to-image";
import { Download, Flame, X } from "@/lib/icons";
import AnimatedNumber from "@/components/AnimatedNumber";
import { grainStyle } from "@/lib/grain";
import { firePlayerConfetti } from "@/lib/confetti";
import { getGameIcon } from "@/lib/gameIcons";
import { getPlayerGradientStyle, getPlayerMainColor, getPlayerVividStyle, isLightPlayerColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import type { RaceFrame, Slide } from "@/lib/wrap";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";
import NightCard, { CARD_H, CARD_W } from "@/components/NightCard";

interface Props {
  slides: Slide[];
  /** players in their usual order, for colours on slides that belong to nobody */
  names: string[];
  fileName: string;
  onClose: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const names2 = (list: string[]) => list.map(getDisplayName).join(" & ");

interface Theme {
  style: CSSProperties;
  /** writing colour for the whole slide */
  fg: string;
}

/** A soft wash of a player's colour (or of all four) on the warm paper background; nothing louder. */
const wash = (spots: { name: string; at: string }[]): CSSProperties => ({
  background: `${spots
    .map(({ name, at }) => `radial-gradient(ellipse 85% 45% at ${at}, ${getPlayerMainColor(name).replace(")", " / 0.16)")} 0%, transparent 75%)`)
    .join(",")}${spots.length ? "," : ""} hsl(var(--background))`,
});

const themeOf = (slide: Slide, names: string[]): Theme => {
  const own = (n: string): Theme => ({ style: wash([{ name: n, at: "50% 0%" }]), fg: "text-foreground" });
  if (slide.accent) return own(slide.accent);
  switch (slide.kind) {
    case "me":
    case "rankpath":
    case "mygames":
    case "versus":
      return own(slide.name);
    case "champion":
      return own(slide.winners[0]);
    case "turn":
    case "streak":
      return own(slide.name);
    default:
      return { style: wash([]), fg: "text-foreground" };
  }
};

/** A name set in the player's own colours. */
const GradientName = ({ name, className, children }: { name: string; className?: string; children: ReactNode }) => (
  <span
    className={cn("inline-block break-words bg-clip-text text-transparent", className)}
    style={{ ...getPlayerVividStyle(name), WebkitBackgroundClip: "text", backgroundClip: "text" }}
  >
    {children}
  </span>
);

const rise = (i: number, reduced: boolean | null) =>
  reduced
    ? {}
    : { initial: { opacity: 0, y: 32 }, animate: { opacity: 1, y: 0 }, transition: { type: "spring" as const, stiffness: 200, damping: 20, delay: 0.1 + i * 0.12 } };

const Label = ({ children }: { children: ReactNode }) => <p className="text-body-sm font-semibold uppercase tracking-[0.18em] opacity-70">{children}</p>;

const BigNumber = ({ value, className }: { value: number; className?: string }) => (
  <span className={cn("font-score font-bold tracking-tight leading-[0.9]", className)}>
    <AnimatedNumber value={value} duration={0.9} />
  </span>
);

const GamePicture = ({ name, className }: { name: string; className?: string }) => {
  const src = getGameIcon(name);
  return src ? <img src={src} alt="" crossOrigin="anonymous" className={cn("object-contain drop-shadow-[0_16px_20px_rgba(60,40,20,0.2)]", className)} /> : null;
};

/** A player's name on their own colour. */
const Chip = ({ name, className, children }: { name: string; className?: string; children?: ReactNode }) => (
  <div className={cn("rounded-[24px]", isLightPlayerColor(name) ? "text-[#2a1b12]" : "text-white", className)} style={getPlayerVividStyle(name)}>
    {children}
  </div>
);

/** The night game by game: bars grow and overtake each other. */
const RaceSlide = ({ frames, names }: { frames: RaceFrame[]; names: string[] }) => {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(reduced ? frames.length - 1 : 0);
  useEffect(() => {
    if (reduced || step >= frames.length - 1) return;
    const t = setTimeout(() => setStep((s) => s + 1), step === 0 ? 1500 : 1300);
    return () => clearTimeout(t);
  }, [step, frames.length, reduced]);

  const frame = frames[step];
  const max = Math.max(1, ...Object.values(frame.totals));
  const order = [...names].sort((a, b) => frame.totals[b] - frame.totals[a] || names.indexOf(a) - names.indexOf(b));

  return (
    <div className="flex h-full flex-col justify-center gap-7 pb-10 pt-24">
      <div>
        <Label>Õhtu mäng mängu haaval</Label>
        <p className="mt-2 text-heading font-semibold opacity-80">
          Mäng {step + 1} / {frames.length}
        </p>
      </div>
      <div className="flex h-28 items-center gap-4">
        <AnimatePresence mode="popLayout">
          <motion.div key={step} initial={reduced ? false : { opacity: 0, scale: 0.5, rotate: -12 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ type: "spring", stiffness: 260, damping: 18 }} className="flex items-center gap-4">
            <GamePicture name={frame.game} className="h-24 w-24 shrink-0" />
            <div>
              <p className="text-title font-bold leading-tight">{frame.game}</p>
              <p className="text-body-sm opacity-70">{names2(frame.winners)} võitis</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex flex-col gap-3">
        {order.map((name) => (
          <motion.div layout key={name} transition={spring.gentle} className="relative h-[70px] overflow-hidden rounded-[22px] bg-foreground/[0.07]">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-[22px]"
              style={getPlayerVividStyle(name)}
              initial={false}
              animate={{ width: `${Math.max(16, (frame.totals[name] / max) * 100)}%` }}
              transition={{ type: "spring", stiffness: 120, damping: 20 }}
            />
            <div className="absolute inset-0 flex items-center justify-between px-5">
              <span className={cn("text-heading font-bold", isLightPlayerColor(name) ? "text-[#2a1b12]" : "text-white")}>{getDisplayName(name)}</span>
              <span className="font-score font-bold tracking-tight text-[26px] leading-none">{frame.totals[name]}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

const SlideBody = ({ slide, names }: { slide: Slide; names: string[] }) => {
  const reduced = useReducedMotion();

  switch (slide.kind) {
    case "intro":
      return (
        <div className="flex h-full flex-col justify-between pb-28 pt-24">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
            {slide.who && (
              <h2 className="mt-4 text-[40px] leading-[1.2]">
                <GradientName name={slide.who}>{getDisplayName(slide.who)}</GradientName>
              </h2>
            )}
            <h1 className={cn("text-[52px] leading-[1.2]", slide.who ? "mt-3" : "mt-4")}>{slide.title}</h1>
          </motion.div>
          <motion.div {...rise(1, reduced)} className="flex items-end justify-center gap-0.5">
            {slide.games.slice(0, 4).map((g, i) => (
              <GamePicture key={g} name={g} className={cn("h-[88px] w-[88px]", i % 2 ? "translate-y-3 rotate-6" : "-rotate-6")} />
            ))}
          </motion.div>
          <div>
            <motion.div {...rise(2, reduced)} className="flex items-baseline gap-4">
              <BigNumber value={slide.plays} className="text-[98px]" />
              <span className="text-title-xl font-bold">{slide.plays === 1 ? "mäng" : "mängu"}</span>
            </motion.div>
            <motion.p {...rise(3, reduced)} className="mt-2 text-heading opacity-75">
              {slide.nights ? `${slide.nights} mänguõhtut · ` : ""}
              {slide.games.length} {slide.games.length === 1 ? "erinev mäng" : "erinevat mängu"}
            </motion.p>
          </div>
        </div>
      );

    case "champion":
      return (
        <div className="flex h-full flex-col justify-center gap-8 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <motion.h1 {...rise(1, reduced)} className="break-words text-[60px] leading-[1.2]">
            <GradientName name={slide.winners[0]}>{names2(slide.winners)}</GradientName>
          </motion.h1>
          <motion.div {...rise(2, reduced)} className="flex items-baseline gap-4">
            <BigNumber value={slide.wins} className="text-[119px]" />
            <span className="text-title-xl font-bold">
              {slide.wins === 1 ? "võit" : "võitu"}
              <span className="block text-body font-medium opacity-70">{slide.plays}-st mängust</span>
            </span>
          </motion.div>
        </div>
      );

    case "points": {
      const night = slide.label.startsWith("Õhtu");
      return (
        <div className="flex h-full flex-col justify-center gap-5 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex flex-col gap-2.5">
            {slide.rows.map((row, i) => (
              <motion.div key={row.name} {...rise(i + 1, reduced)}>
                <Chip name={row.name} className="flex items-center justify-between gap-3 px-5 py-4">
                  <span className="min-w-0">
                    <span className="block truncate text-title font-bold">{getDisplayName(row.name)}</span>
                    <span className="block text-body-sm font-medium opacity-75">
                      {plural(row.wins, "võit", "võitu")} · {row.played} {night ? "mängust" : "mängu"}
                    </span>
                  </span>
                  <span className="flex items-baseline gap-1 font-score font-bold tracking-tight leading-none">
                    {night && <span className="text-3xl">+</span>}
                    <span className="text-[56px]">
                      <AnimatedNumber value={row.points} duration={0.9} />
                    </span>
                  </span>
                </Chip>
              </motion.div>
            ))}
          </div>
        </div>
      );
    }

    case "season": {
      // bars start a bit below the lowest total, so the night's change is visible
      const floor = Math.floor(Math.min(...slide.rows.map((r) => r.before)) * 0.75);
      const top = Math.max(floor + 1, ...slide.rows.map((r) => Math.max(r.before, r.after)));
      const share = (v: number) => Math.max(6, ((v - floor) / (top - floor)) * 100);
      return (
        <div className="flex h-full flex-col justify-center gap-6 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex flex-col gap-3">
            {slide.rows.map((row, i) => {
              const moved = row.rankBefore - row.rankAfter;
              return (
                <div key={row.name}>
                  <div className="mb-1 flex items-baseline justify-between px-1">
                    <span className="text-body font-bold">
                      {i + 1}. {getDisplayName(row.name)}
                      {moved !== 0 && <span className="ml-2 text-body-sm font-semibold opacity-80">{moved > 0 ? `▲ ${moved}` : `▼ ${-moved}`}</span>}
                    </span>
                    <span className="text-body-sm font-medium opacity-70">
                      {row.before} → <span className="font-score font-bold tracking-tight text-[17px]">{row.after}</span>
                      {row.after > row.before && <span className="ml-1 font-semibold">(+{row.after - row.before})</span>}
                    </span>
                  </div>
                  <div className="relative h-[46px] overflow-hidden rounded-[16px] bg-foreground/[0.07]">
                    <motion.div
                      className="absolute inset-y-0 left-0 rounded-[16px]"
                      style={getPlayerVividStyle(row.name)}
                      initial={{ width: `${share(row.before)}%` }}
                      animate={{ width: `${share(row.after)}%` }}
                      transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 60, damping: 18, delay: 1 + i * 0.12 }}
                    />
                    <div className="absolute inset-y-0 w-0.5 bg-foreground/50" style={{ left: `${share(row.before)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <motion.p {...rise(5, reduced)} className="text-body-sm opacity-65">
            Valge joon näitab seisu enne õhtut.
          </motion.p>
        </div>
      );
    }

    case "race":
      return <RaceSlide frames={slide.frames} names={names} />;

    case "podium": {
      const max = Math.max(1, ...slide.rows.map((r) => r.wins));
      return (
        <div className="flex h-full flex-col justify-center gap-8 pb-12 pt-24">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex h-[400px] items-end gap-2.5">
            {slide.rows.map((row, i) => (
              <div key={row.name} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2" style={{ height: "100%" }}>
                <motion.span {...rise(i + 3, reduced)} className="font-score font-bold tracking-tight text-[34px] leading-none">
                  {row.wins}
                </motion.span>
                <motion.div
                  initial={reduced ? false : { height: 0 }}
                  animate={{ height: `${Math.max(8, (row.wins / max) * 78)}%` }}
                  transition={{ type: "spring", stiffness: 70, damping: 16, delay: 0.3 + i * 0.15 }}
                  className={cn("w-full rounded-t-[26px] rounded-b-[10px]", isLightPlayerColor(row.name) ? "text-[#2a1b12]" : "text-white")}
                  style={getPlayerVividStyle(row.name)}
                />
                <span className="w-full truncate text-center text-body-sm font-bold">{getDisplayName(row.name)}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "turn":
      return (
        <div className="flex h-full flex-col justify-center gap-7 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <motion.h1 {...rise(1, reduced)} className="text-[56px] leading-[1.2]">
            <GradientName name={slide.name}>{getDisplayName(slide.name)}</GradientName>
          </motion.h1>
          <motion.p {...rise(2, reduced)} className="text-title-xl font-bold leading-snug">
            {slide.label === "Pöördepunkt"
              ? `Pärast ${slide.behindAfter}. mängu ei juhtinud veel. Lõpuks võttis õhtu ikkagi.`
              : "Võttis õhtu koju."}
          </motion.p>
          {slide.changes >= 2 && (
            <motion.p {...rise(3, reduced)} className="text-heading opacity-75">
              Liider vahetus õhtu jooksul {slide.changes} korda.
            </motion.p>
          )}
        </div>
      );

    case "streak":
      return (
        <div className="flex h-full flex-col justify-center gap-7 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <motion.h1 {...rise(1, reduced)} className="text-[56px] leading-[1.2]">
            <GradientName name={slide.name}>{getDisplayName(slide.name)}</GradientName>
          </motion.h1>
          <motion.div {...rise(2, reduced)} className="flex items-baseline gap-4">
            <BigNumber value={slide.length} className="text-[119px]" />
            <span className="flex items-center gap-2 text-title-xl font-bold">
              järjest
              <Flame className="h-8 w-8" strokeWidth={2.5} />
            </span>
          </motion.div>
          <motion.p {...rise(3, reduced)} className="text-heading opacity-80">
            {slide.gameNames.join(" → ")}
          </motion.p>
        </div>
      );

    case "nemesis":
      return (
        <div className="flex h-full flex-col justify-center gap-7 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex items-stretch gap-3">
            {[
              { name: slide.a, n: slide.aWins },
              { name: slide.b, n: slide.bWins },
            ].map((side, i) => (
              <Chip key={side.name} name={side.name} className="flex min-w-0 flex-1 flex-col items-center gap-3 px-3 py-8">
                <motion.span {...rise(i + 1, reduced)} className="w-full truncate text-center text-title font-bold">
                  {getDisplayName(side.name)}
                </motion.span>
                <motion.span {...rise(i + 2, reduced)} className="font-score font-bold tracking-tight text-[67px] leading-[0.9]">
                  {side.n}
                </motion.span>
              </Chip>
            ))}
          </div>
          <motion.p {...rise(3, reduced)} className="text-title font-bold leading-snug">
            Otse võrreldes oli {getDisplayName(slide.a)} ees {slide.aWins} korda, {getDisplayName(slide.b)} {slide.bWins} korda.
          </motion.p>
        </div>
      );

    case "favourite":
      return (
        <div className="flex h-full flex-col justify-center gap-6 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <motion.div {...rise(1, reduced)} className="flex justify-center">
            <GamePicture name={slide.game} className="h-60 w-60" />
          </motion.div>
          <motion.h1 {...rise(2, reduced)} className="text-[40px] leading-[1.2]">
            {slide.game}
          </motion.h1>
          <motion.p {...rise(3, reduced)} className="text-title font-semibold opacity-85">
            {slide.times}× laua peal{slide.kings.length ? ` · kõige rohkem võite: ${names2(slide.kings)}` : ""}
          </motion.p>
        </div>
      );

    case "kings":
      return (
        <div className="flex h-full flex-col justify-center gap-5 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex flex-col gap-2.5">
            {slide.rows.map((row, i) => (
              <motion.div key={row.game} {...rise(i + 1, reduced)}>
                <Chip name={row.name} className="flex items-center gap-3 px-4 py-2.5">
                  <GamePicture name={row.game} className="h-12 w-12 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-sm font-semibold opacity-80">{row.game}</span>
                    <span className="block truncate text-title font-bold leading-tight">{getDisplayName(row.name)}</span>
                  </span>
                  <span className="font-score font-bold tracking-tight text-[22px] leading-none">
                    {row.wins}/{row.of}
                  </span>
                </Chip>
              </motion.div>
            ))}
          </div>
        </div>
      );

    case "titles":
      return (
        <div className="flex h-full flex-col justify-center gap-5 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex flex-col gap-2.5">
            {slide.rows.map((row, i) => (
              <motion.div key={row.name} {...rise(i + 1, reduced)}>
                <Chip name={row.name} className="px-5 py-3.5">
                  <p className="text-body-sm font-semibold opacity-80">{getDisplayName(row.name)}</p>
                  <p className="mt-0.5 text-title leading-[1.3]">{row.title}</p>
                  <p className="text-body-sm font-medium opacity-75">{row.note}</p>
                </Chip>
              </motion.div>
            ))}
          </div>
        </div>
      );

    case "facts":
      return (
        <div className="flex h-full flex-col justify-center gap-5 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex flex-col gap-6">
            {slide.rows.map((row, i) => (
              <motion.div key={row.text} {...rise(i + 1, reduced)}>
                <p className="font-score font-bold tracking-tight text-[45px] leading-[1.05]">{row.big}</p>
                <p className="mt-1 text-title font-semibold opacity-80">{row.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      );

    case "months": {
      const max = Math.max(1, ...slide.counts);
      const short = ["jan", "veb", "mär", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "det"];
      return (
        <div className="flex h-full flex-col justify-center gap-7 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex h-[300px] items-end gap-1.5">
            {slide.counts.map((c, i) => (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5" style={{ height: "100%" }}>
                <span className="text-caption font-bold opacity-70">{c || ""}</span>
                <motion.div
                  initial={reduced ? false : { height: 0 }}
                  animate={{ height: `${c ? Math.max(6, (c / max) * 80) : 1.5}%` }}
                  transition={{ type: "spring", stiffness: 80, damping: 16, delay: 0.2 + i * 0.06 }}
                  className="w-full rounded-t-[10px] rounded-b-[4px]"
                  style={i === slide.best ? getPlayerVividStyle(names[0]) : { background: "color-mix(in srgb, currentColor 18%, transparent)" }}
                />
                <span className="text-caption font-semibold opacity-60">{short[i]}</span>
              </div>
            ))}
          </div>
          <motion.div {...rise(3, reduced)}>
            <p className="text-title font-bold">Kõige rohkem mänguõhtuid: {short[slide.best]} ({slide.counts[slide.best]})</p>
            {slide.note && <p className="mt-1 text-heading opacity-75">{slide.note}.</p>}
          </motion.div>
        </div>
      );
    }

    case "me":
      return (
        <div className="flex h-full flex-col justify-center gap-7 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <motion.h1 {...rise(1, reduced)} className="text-[48px] leading-[1.2]">
            <GradientName name={slide.name}>{getDisplayName(slide.name)}</GradientName>
          </motion.h1>
          <motion.div {...rise(2, reduced)} className="flex flex-wrap items-baseline gap-x-4">
            {typeof slide.big === "number" ? <BigNumber value={slide.big} className="text-[119px]" /> : <span className="font-score font-bold tracking-tight text-[59px] leading-[1.05]">{slide.big}</span>}
            <span className="text-title-xl font-bold">{slide.unit}</span>
          </motion.div>
          <motion.p {...rise(3, reduced)} className="text-title font-semibold opacity-85">
            {slide.sub}
          </motion.p>
        </div>
      );

    case "rankpath": {
      const n = slide.frames.length;
      const W = 330;
      const H = 300;
      const x = (i: number) => 22 + (i * (W - 44)) / Math.max(1, n - 1);
      const y = (rank: number) => 24 + ((rank - 1) / 3) * (H - 48);
      const d = slide.frames.map((f, i) => `${i ? "L" : "M"}${x(i)},${y(f.rank)}`).join(" ");
      const main = getPlayerMainColor(slide.name);
      return (
        <div className="flex h-full flex-col justify-center gap-6 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible">
              {[1, 2, 3, 4].map((r) => (
                <g key={r}>
                  <line x1={0} x2={W} y1={y(r)} y2={y(r)} stroke="currentColor" strokeOpacity={0.12} strokeDasharray="3 6" />
                  <text x={0} y={y(r) - 8} fontSize={12} fontWeight={700} fill="currentColor" opacity={0.5}>
                    {r}.
                  </text>
                </g>
              ))}
              <motion.path d={d} fill="none" stroke={main} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.4, ease: "easeInOut", delay: 0.3 }} />
              {slide.frames.map((f, i) => (
                <motion.circle key={i} cx={x(i)} cy={y(f.rank)} r={9} fill="hsl(var(--background))" stroke={main} strokeWidth={5} initial={reduced ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + (i / n) * 1.3, type: "spring", stiffness: 300, damping: 15 }} style={{ transformOrigin: `${x(i)}px ${y(f.rank)}px` }} />
              ))}
            </svg>
            <div className="relative mt-3 h-10">
              {slide.frames.map((f, i) => (
                <div key={i} className="absolute -translate-x-1/2" style={{ left: `${(x(i) / W) * 100}%` }}>
                  <GamePicture name={f.game} className="h-9 w-9" />
                </div>
              ))}
            </div>
          </div>
          <motion.p {...rise(3, reduced)} className="text-title font-bold">
            Lõpetasid õhtu {slide.frames[n - 1].rank}. kohal.
          </motion.p>
        </div>
      );
    }

    case "mygames":
      return (
        <div className="flex h-full flex-col justify-center gap-5 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          <div className="flex flex-col gap-2.5">
            {slide.rows.map((row, i) => (
              <motion.div key={row.game} {...rise(i + 1, reduced)}>
                <Chip name={slide.name} className="flex items-center gap-3 px-4 py-2.5">
                  <GamePicture name={row.game} className="h-14 w-14 shrink-0" />
                  <span className="min-w-0 flex-1 truncate text-title font-bold">{row.game}</span>
                  <span className="font-score font-bold tracking-tight text-[22px] leading-none">
                    {row.wins}/{row.of}
                  </span>
                </Chip>
              </motion.div>
            ))}
          </div>
        </div>
      );

    case "versus":
      return (
        <div className="flex h-full flex-col justify-center gap-6 pb-10 pt-20">
          <motion.div {...rise(0, reduced)}>
            <Label>{slide.label}</Label>
          </motion.div>
          {[
            { text: "Kõige sagedamini ees", v: slide.ahead },
            { text: "Kõige sagedamini sinust ees", v: slide.behind },
          ].map(
            (row, i) =>
              row.v && (
                <motion.div key={row.text} {...rise(i + 1, reduced)}>
                  <p className="mb-2 text-body font-semibold opacity-70">{row.text}</p>
                  <Chip name={row.v.other} className="flex items-center justify-between px-5 py-5">
                    <span className="text-3xl font-bold">{getDisplayName(row.v.other)}</span>
                    <span className="font-score font-bold tracking-tight text-[34px] leading-none">
                      {row.v.n}
                      <span className="text-title-xl opacity-70">/{row.v.of}</span>
                    </span>
                  </Chip>
                </motion.div>
              ),
          )}
        </div>
      );

    case "card":
      return null; // drawn by the story itself, at a fixed size

    case "outro":
      return (
        <div className="flex h-full flex-col items-center justify-center gap-6 pb-10 pt-20 text-center">
          <motion.h1 {...rise(0, reduced)} className="text-[44px] leading-[1.25]">
            {slide.title}
          </motion.h1>
          <motion.p {...rise(1, reduced)} className="text-heading opacity-75">
            Salvesta pilt ja saada see grupivestlusesse.
          </motion.p>
        </div>
      );
  }
};

/** The share card, scaled to the screen; the saved picture is always the full-size card. */
const CardView = ({ slide, cardRef }: { slide: Extract<Slide, { kind: "card" }>; cardRef: React.RefObject<HTMLDivElement> }) => {
  const reduced = useReducedMotion();
  // the story has the top bar above and the save button below
  const scale = Math.min((window.innerWidth - 40) / CARD_W, (window.innerHeight - 170) / CARD_H, 0.62);
  return (
    <div className="flex h-full items-center justify-center pb-16 pt-14">
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.88, rotate: -2, y: 30 }}
        animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
        transition={{ type: "spring", stiffness: 170, damping: 16, delay: 0.15 }}
        style={{ width: CARD_W * scale, height: CARD_H * scale }}
        className="relative shrink-0 overflow-hidden rounded-[22px] shadow-[0_24px_50px_-18px_rgba(60,40,20,0.45)]"
      >
        <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: CARD_W, height: CARD_H }}>
          <NightCard ref={cardRef} slide={slide} />
        </div>
      </motion.div>
    </div>
  );
};

/** Full-screen story: tap the right side for the next card, the left for the one before. */
const WrapStory = ({ slides, names, fileName, onClose }: Props) => {
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const slide = slides[index];
  const isCard = slide.kind === "card";
  const canShare = typeof navigator !== "undefined" && !!navigator.canShare && !/Mac|Win|Linux x86/.test(navigator.platform ?? "");

  const theme = themeOf(slide, names);

  useEffect(() => {
    if (slide.kind === "champion") firePlayerConfetti(slide.winners[0]);
  }, [slide]);

  const go = (step: number) => {
    const next = index + step;
    if (next < 0) return;
    if (next >= slides.length) return onClose();
    setIndex(next);
  };

  const save = async () => {
    const target = isCard ? card.current : frame.current;
    if (!target || saving) return;
    setSaving(true);
    try {
      const dataUrl = await toPng(target, isCard ? { pixelRatio: 1, cacheBust: true, width: CARD_W, height: CARD_H, style: { transform: "none" } } : { pixelRatio: 2, cacheBust: true });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `${fileName} ${index + 1}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share(isCard ? { files: [file], text: "Kes täna võitis? lauakad.ee" } : { files: [file] });
      } else {
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = file.name;
        a.click();
      }
    } catch {
      // cancelling the share sheet lands here too, nothing to report
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[10000] bg-background"
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.6 }}
      onDragEnd={(_, info) => info.offset.y > 120 && onClose()}
    >
      <div ref={frame} className="relative h-full overflow-hidden bg-background">
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={theme.style}
          >
            <div className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-multiply" style={grainStyle} />
            <div className={cn("relative mx-auto h-full max-w-lg px-7", theme.fg)}>
              {slide.kind === "card" ? <CardView slide={slide} cardRef={card} /> : <SlideBody slide={slide} names={names} />}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* tap zones, under the buttons */}
      <button type="button" aria-label="Eelmine" className="absolute inset-y-0 left-0 w-1/3" onClick={() => go(-1)} />
      <button type="button" aria-label="Järgmine" className="absolute inset-y-0 right-0 w-2/3" onClick={() => go(1)} />

      <div className={cn("pointer-events-none absolute inset-x-0 top-0 px-4 pt-[max(env(safe-area-inset-top),14px)]", theme.fg)}>
        <div className="flex gap-1.5">
          {slides.map((_, i) => (
            <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,currentColor_22%,transparent)]">
              <motion.div
                className="h-full rounded-full bg-current"
                initial={false}
                animate={{ width: i <= index ? "100%" : "0%" }}
                transition={{ duration: 0.25 }}
              />
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        aria-label="Sulge"
        onClick={onClose}
        className={"absolute right-4 top-[calc(max(env(safe-area-inset-top),14px)+22px)] flex h-11 w-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,currentColor_16%,transparent)] backdrop-blur " + theme.fg + " tap-nav"}
      >
        <X className="h-5 w-5" strokeWidth={2.5} />
      </button>
      <button
        type="button"
        onClick={save}
        disabled={saving}
        className="absolute bottom-[max(env(safe-area-inset-bottom),24px)] right-5 flex h-14 items-center gap-2 rounded-full bg-white px-6 text-body font-semibold text-[#1d1612] shadow-lg tap-button disabled:opacity-60"
      >
        <Download className="h-5 w-5" strokeWidth={2.5} />
        {isCard && canShare ? "Jaga gruppi" : "Salvesta pilt"}
      </button>
    </motion.div>,
    document.body,
  );
};

export default WrapStory;
