import { motion, useReducedMotion } from "motion/react";
import { Hand } from "lucide-react";
import { getPlayerSlot } from "@/data/gamesData";
import { grainStyle } from "@/lib/grain";
import { getDisplayName } from "@/lib/playerNames";

interface Props {
  /** current totals, highest first */
  standings: { name: string; score: number }[];
  sujefaStandings: { name: string; wins: number }[];
  onEditSujefa: (playerName: string, wins: number) => void;
  onOpenPlayer: (playerName: string) => void;
}

/** Each tile's area is the player's share of all points scored. */
const ScoreMosaic = ({ standings, sujefaStandings, onEditSujefa, onOpenPlayer }: Props) => {
  const reducedMotion = useReducedMotion();
  const sum = standings.reduce((a, s) => a + s.score, 0);
  // A floor keeps a tile with very few points readable.
  const weight = (score: number) => (sum === 0 ? 1 : Math.max(score, sum * 0.1));
  // Two rows of two: a row is as tall as its two players' share, and split between them by theirs.
  const rows = [standings.slice(0, 2), standings.slice(2)].filter((row) => row.length > 0);

  return (
    <div className="flex h-[clamp(420px,calc(100dvh-270px),600px)] flex-col gap-1.5 px-2 pb-2">
      {rows.map((row, r) => (
        <div key={r} className="flex min-h-0 basis-0 gap-1.5" style={{ flexGrow: row.reduce((a, s) => a + weight(s.score), 0) }}>
          {row.map(({ name, score }, c) => {
            const i = r * 2 + c;
            const slot = getPlayerSlot(name);
            const wins = sujefaStandings.find((s) => s.name === name)?.wins;
            return (
              <motion.div
                key={name}
                initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 24, delay: i * 0.06 }}
                className="relative isolate min-w-0 basis-0 overflow-hidden rounded-[28px] text-white [container-type:size]"
                style={{
                  flexGrow: weight(score),
                  background: `radial-gradient(circle at 18% 8%, rgba(255,255,255,0.34), transparent 60%), radial-gradient(circle at 92% 100%, rgba(255,255,255,0.22), transparent 65%), hsl(var(--p-${slot}-main))`,
                }}
              >
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay" style={grainStyle} />
                <button
                  type="button"
                  aria-label={`${getDisplayName(name)}, ${score} punkti`}
                  onClick={() => onOpenPlayer(name)}
                  className="absolute inset-0 rounded-[28px]"
                />
                <div className="pointer-events-none flex h-full flex-col justify-between p-4">
                  <div>
                    <p className="truncate font-heading text-[clamp(15px,11cqw,22px)] font-bold leading-[1.5]">{getDisplayName(name)}</p>
                    {wins !== undefined && (
                      <button
                        type="button"
                        onClick={() => onEditSujefa(name, wins)}
                        aria-label={`Sujefa: ${wins}`}
                        className="pointer-events-auto relative mt-0.5 inline-flex items-center gap-1 rounded-full bg-white/25 px-2.5 py-1 text-xs font-semibold transition-transform active:scale-90"
                      >
                        <Hand className="h-3.5 w-3.5" />
                        {wins}
                      </button>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-score text-[min(44cqw,36cqh)] tabular-nums leading-none">{score}</p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export default ScoreMosaic;
