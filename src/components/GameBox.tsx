import { motion, useReducedMotion } from "motion/react";
import LeaderRibbon from "@/components/LeaderRibbon";
import type { Game } from "@/data/gamesData";
import { getGameIcon } from "@/lib/gameIcons";
import { grainStyle } from "@/lib/grain";
import { spring } from "@/lib/motion";
import { hashName, type Sleeve } from "@/lib/sleeves";

interface Props {
  game: Game;
  sleeve: Sleeve;
  delay?: number;
  onOpen: () => void;
}

export const BOX_HEIGHT = 68;
export const boxClass =
  "relative flex w-full items-center gap-3.5 overflow-hidden rounded-[8px] px-4 text-left shadow-[0_5px_8px_-3px_rgba(60,40,20,0.28),inset_0_-4px_0_rgba(0,0,0,0.07),inset_0_2px_0_rgba(255,255,255,0.7)]";

/** How a box lies in a stack: small differences, always the same for a given game. */
export const boxLie = (name: string) => {
  const hash = hashName(name);
  return {
    side: hash % 2 ? 1 : -1,
    shift: ((hash >> 4) % 7) - 3,
    tilt: (((hash >> 7) % 3) - 1) * 0.15,
    width: 92 + (hash % 3) * 2,
    // only the spinner sways its boxes
    wobble: 4 + (hash % 5),
  };
};

/** What is printed on the side of a box. */
export const BoxFace = ({ game }: { game: Game }) => {
  const rounds = game.players[0]?.scores.length || 0;
  const best = Math.max(...game.players.map((p) => p.total));
  const leaders =
    rounds > 0
      ? game.players.filter((p) => p.total === best).map((p) => p.name)
      : [];
  const icon = getGameIcon(game.name, game.iconUrl);

  return (
    <>
      {/* edges of the lid */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-2 w-px bg-black/[0.07]"
      />
      <span
        aria-hidden
        className="absolute inset-y-0 right-2 w-px bg-black/[0.07]"
      />
      <span
        aria-hidden
        className="absolute inset-0 bg-gradient-to-r from-black/[0.05] via-white/10 to-black/[0.05]"
      />
      <span
        aria-hidden
        className="absolute inset-0 opacity-50 mix-blend-overlay"
        style={grainStyle}
      />
      {icon ? (
        <img
          data-flight="icon"
          src={icon}
          alt=""
          draggable={false}
          className="relative ml-2 h-11 w-11 shrink-0 object-contain drop-shadow"
        />
      ) : (
        <span className="ml-2 h-11 w-11 shrink-0" />
      )}
      <span className="relative flex min-w-0 flex-1 items-center gap-2">
        <span
          data-flight="title"
          className="truncate font-heading text-body font-bold leading-[1.55]"
        >
          {game.name}
          {game.isSmallGame && <span className="ml-1 opacity-70">*</span>}
        </span>
        <span
          aria-label={`${rounds} ${rounds === 1 ? "kord" : "korda"}`}
          className="flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded-full bg-black/[0.08] px-1.5 text-caption font-bold leading-none tabular-nums"
        >
          {rounds}
        </span>
      </span>
      {leaders.length > 0 ? (
        <span className="relative mr-1 self-start">
          <LeaderRibbon names={leaders} />
        </span>
      ) : (
        <span className="mr-1 w-[24px] shrink-0" />
      )}
    </>
  );
};

/** One board game box lying in the stack. Tap it and its icon and name travel into the sheet. */
const GameBox = ({ game, sleeve, delay = 0, onOpen }: Props) => {
  // Small differences keep it looking like a stack, and each box always sits the same way.
  const { side, shift, tilt, width } = boxLie(game.name);

  const reducedMotion = useReducedMotion();

  return (
    // falls onto the stack
    <motion.div
      initial={
        reducedMotion ? false : { opacity: 0, y: -140, rotate: side * 4 }
      }
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      transition={{
        delay,
        ...spring.sheet,
        opacity: { delay, duration: 0.08 },
      }}
      className="relative mx-auto"
      style={{ width: `${width}%`, left: shift }}
    >
      <div>
        <button
          type="button"
          data-game-box={game.id}
          onClick={onOpen}
          className={`${boxClass} tap-row`}
          style={{
            height: BOX_HEIGHT,
            background: sleeve.fill,
            color: sleeve.ink,
          }}
        >
          <BoxFace game={game} />
        </button>
      </div>
    </motion.div>
  );
};

export default GameBox;
