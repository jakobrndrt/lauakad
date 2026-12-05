import { useRef } from "react";
import { motion, useAnimationControls, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { getGameIcon } from "@/lib/gameIcons";
import { grainStyle } from "@/lib/grain";
import { getDisplayName } from "@/lib/playerNames";
import { hashName, type Sleeve } from "@/lib/sleeves";

interface Props {
  game: Game;
  sleeve: Sleeve;
  sway: MotionValue<number>;
  delay?: number;
  onOpen: () => void;
}

const PULL_TO_OPEN = 60;

export const BOX_HEIGHT = 68;
export const boxClass =
  "relative flex w-full items-center gap-3 overflow-hidden rounded-[8px] px-3 text-left shadow-[0_5px_8px_-3px_rgba(60,40,20,0.28),inset_0_-4px_0_rgba(0,0,0,0.07),inset_0_2px_0_rgba(255,255,255,0.7)]";

/** How a box lies in a stack: small differences, always the same for a given game. */
export const boxLie = (name: string) => {
  const hash = hashName(name);
  return {
    side: hash % 2 ? 1 : -1,
    shift: ((hash >> 4) % 7) - 3,
    tilt: (((hash >> 7) % 3) - 1) * 0.15,
    width: 92 + (hash % 3) * 2,
    wobble: 4 + (hash % 5),
  };
};

/** What is printed on the side of a box. */
export const BoxFace = ({ game }: { game: Game }) => {
  const rounds = game.players[0]?.scores.length || 0;
  const ranked = [...game.players].sort((a, b) => b.total - a.total);
  const leader = rounds > 0 && ranked[0]?.total > (ranked[1]?.total ?? -1) ? ranked[0] : null;
  const icon = getGameIcon(game.name, game.iconUrl);

  return (
    <>
      {/* edges of the lid */}
      <span aria-hidden className="absolute inset-y-0 left-2 w-px bg-black/[0.07]" />
      <span aria-hidden className="absolute inset-y-0 right-2 w-px bg-black/[0.07]" />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/[0.05] via-white/10 to-black/[0.05]" />
      <span aria-hidden className="absolute inset-0 opacity-50 mix-blend-overlay" style={grainStyle} />
      {icon ? <img data-flight="icon" src={icon} alt="" draggable={false} className="relative ml-1 h-11 w-11 shrink-0 object-contain drop-shadow" /> : <span className="h-11 w-11 shrink-0" />}
      <span data-flight="title" className="relative min-w-0 flex-1 truncate font-heading text-[17px] font-bold leading-[1.6]">
        {game.name}
        {game.isSmallGame && <span className="ml-1 opacity-70">*</span>}
      </span>
      <span className="relative shrink-0 text-sm font-semibold tabular-nums">{rounds}×</span>
      {leader ? (
        <span
          role="img"
          aria-label={`Juhib ${getDisplayName(leader.name)}`}
          className="relative mr-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white shadow-sm"
          style={{ background: `hsl(var(--p-${getPlayerSlot(leader.name)}-main))` }}
        />
      ) : (
        <span className="mr-1 h-3.5 w-3.5 shrink-0" />
      )}
    </>
  );
};

/** One board game box lying in the stack. Tap it, or pull it out sideways. */
const GameBox = ({ game, sleeve, sway, delay = 0, onOpen }: Props) => {
  const hash = hashName(game.name);

  // Small differences keep it looking like a stack, and each box always sits the same way.
  const { side, shift, tilt, width } = boxLie(game.name);

  const reducedMotion = useReducedMotion();
  const wobble = useTransform(sway, (v) => (reducedMotion ? 0 : v * side * boxLie(game.name).wobble));
  const controls = useAnimationControls();
  const dragged = useRef(false);
  const busy = useRef(false);

  const pullOut = async (direction: number) => {
    if (busy.current) return;
    busy.current = true;
    if (!reducedMotion) {
      await controls.start({ x: direction * 70, scale: 1.04, transition: { duration: 0.1, ease: "easeOut" } });
    }
    onOpen();
    await controls.start({ x: 0, scale: 1, transition: { delay: 0.2, type: "spring", stiffness: 450, damping: 30 } });
    busy.current = false;
  };

  return (
    // falls onto the stack
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: -140, rotate: side * 4 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      transition={{ delay, type: "spring", stiffness: 600, damping: 32, opacity: { delay, duration: 0.08 } }}
      className="relative mx-auto"
      style={{ width: `${width}%`, left: shift }}
    >
      <motion.div style={{ x: wobble }}>
        <motion.button
          type="button"
          data-game-box={game.id}
          animate={controls}
          drag="x"
          dragSnapToOrigin
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.65}
          whileTap={{ scale: 0.98 }}
          onPointerDown={() => (dragged.current = false)}
          onDragStart={() => (dragged.current = true)}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > PULL_TO_OPEN) {
              onOpen();
            }
          }}
          onClick={() => {
            if (!dragged.current) pullOut(side);
          }}
          className={boxClass}
          style={{ height: BOX_HEIGHT, background: sleeve.fill, color: sleeve.ink }}
        >
          <BoxFace game={game} />
        </motion.button>
      </motion.div>
    </motion.div>
  );
};

export default GameBox;
