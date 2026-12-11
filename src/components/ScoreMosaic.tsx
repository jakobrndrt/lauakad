import { motion, useReducedMotion } from "motion/react";
import { Hand } from "@/lib/icons";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { getDisplayName } from "@/lib/playerNames";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";

interface Props {
  /** current totals, highest first */
  standings: { name: string; score: number }[];
  sujefaStandings: { name: string; wins: number }[];
  /** left out for viewers, who see the count but cannot change it */
  onEditSujefa?: (playerName: string) => void;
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
    <div className="flex max-h-[600px] min-h-[320px] flex-1 flex-col gap-1.5 px-2">
      {rows.map((row, r) => (
        <div key={r} className="flex min-h-0 basis-0 gap-1.5" style={{ flexGrow: row.reduce((a, s) => a + weight(s.score), 0) }}>
          {row.map(({ name, score }, c) => {
            const i = r * 2 + c;
            const wins = sujefaStandings.find((s) => s.name === name)?.wins;
            return (
              <motion.div
                key={name}
                data-player={name}
                initial={reducedMotion ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...spring.soft, delay: i * 0.025 }}
                className={cn("relative isolate min-w-0 basis-0 overflow-hidden rounded-[28px] [container-type:size]", getPlayerTextColor(name))}
                style={{ flexGrow: weight(score), ...getPlayerGradientStyle(name) }}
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
                    <p data-flight="title" className="truncate font-heading text-[clamp(15px,11cqw,22px)] font-bold">{getDisplayName(name)}</p>
                    {wins !== undefined && (
                      <button
                        type="button"
                        disabled={!onEditSujefa}
                        onClick={() => onEditSujefa?.(name)}
                        aria-label={`Sujefa: ${wins}`}
                        className="pointer-events-auto relative mt-0.5 inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-caption font-semibold tap-nav"
                      >
                        <Hand className="h-3.5 w-3.5" />
                        {wins}
                      </button>
                    )}
                  </div>
                  <div className="text-right">
                    <p data-flight="score" className="font-score font-bold tracking-tight text-[min(30cqw,25cqh)] tabular-nums leading-none">{score}</p>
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
