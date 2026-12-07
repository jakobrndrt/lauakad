import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity, type MotionValue,
} from "motion/react";
import { BOX_HEIGHT, BoxFace, boxClass, boxLie } from "@/components/GameBox";
import { BookOpen, Calculator, RotateCw, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import type { Game } from "@/data/gamesData";
import { gameQuestionLinks } from "@/lib/askClaude";
import { grainStyle } from "@/lib/grain";
import { getPlayerGradientStyle, getPlayerTextColor } from "@/lib/playerColors";
import { cn } from "@/lib/utils";
import { getGameIcon } from "@/lib/gameIcons";
import { getGameStats } from "@/lib/gameStats";
import { getDisplayName } from "@/lib/playerNames";
import { getSleeve, headerFill, type Sleeve } from "@/lib/sleeves";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  games: Game[];
  covers: Record<string, string>;
}

const SPIN_SECONDS = 2.8;
const STEP = BOX_HEIGHT + 2;
const COPIES = 5;
/** How long the picked box stays pulled out before the result takes over. */
const PULL_MS = 400;

/** A box rolling past in the picker. Whichever is in the middle slot stands out. */
const RollingBox = ({ game, sleeve, sway, y, offset, pulled }: {
  game: Game; sleeve: Sleeve; sway: MotionValue<number>;
  /** scroll position of the pile */
  y: MotionValue<number>;
  /** where `y` has to be for this box to sit in the middle */
  offset: number;
  pulled: boolean;
}) => {
  const { side, shift, tilt, width, wobble } = boxLie(game.name);
  const x = useTransform(sway, (v) => v * side * wobble * 2);
  const rotate = useTransform(sway, (v) => tilt + v * side * 1.2);
  // exactly one box is lit at a time, so the highlight ticks from box to box
  const focus = useTransform(y, (v) => (Math.abs(v - offset) <= STEP / 2 ? 1 : 0));
  const scale = useTransform(focus, [0, 1], [0.94, 1.07]);
  const opacity = useTransform(focus, [0, 1], [0.38, 1]);
  return (
    <motion.div className="mx-auto" style={{ x, rotate, width: `${width}%`, height: STEP, position: "relative", left: shift }}>
      <motion.div style={{ scale, opacity }}>
        <motion.div
          className={boxClass}
          style={{ height: BOX_HEIGHT, background: sleeve.fill, color: sleeve.ink }}
          animate={{ x: pulled ? side * 12 : 0, scale: pulled ? 1.03 : 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
        >
          <BoxFace game={game} />
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

const GameSpinner = ({ open, onOpenChange, games, covers }: Props) => (
  <Drawer open={open} onOpenChange={onOpenChange}>
    <DrawerContent
      className="inset-x-0 bottom-0 max-h-[96dvh] rounded-b-none rounded-t-[32px]"
      style={{ background: "hsl(var(--background))" }}
      aria-describedby={undefined}
    >
      <Picker games={games} covers={covers} onClose={() => onOpenChange(false)} />
    </DrawerContent>
  </Drawer>
);

const Picker = ({ games, covers, onClose }: { games: Game[]; covers: Record<string, string>; onClose: () => void }) => {
  const [picked, setPicked] = useState<{ game: Game; index: number } | null>(null);
  const [landed, setLanded] = useState<number | null>(null);
  const [height, setHeight] = useState(0);
  const y = useMotionValue(0);
  const stopRef = useRef<() => void>();
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const speed = useVelocity(y);
  const sway = useSpring(useTransform(speed, [-2200, 0, 2200], reducedMotion ? [0, 0, 0] : [-1, 0, 1]), {
    stiffness: 260,
    damping: 9,
  });

  const setViewport = useCallback((node: HTMLDivElement | null) => {
    if (node) setHeight(node.clientHeight);
  }, []);

  // The collection, repeated so there is plenty to roll past.
  const boxes = useMemo(
    () =>
      Array.from({ length: games.length * COPIES }, (_, i) => {
        const game = games[i % games.length];
        return { game, sleeve: getSleeve(game.id, games) };
      }),
    [games],
  );

  const spin = useCallback(() => {
    if (!games.length || !height) return;
    stopRef.current?.();
    setPicked(null);
    setLanded(null);
    const n = games.length;
    const target = Math.floor(Math.random() * n);
    const index = n + target;
    const centre = (i: number) => height / 2 - (i * STEP + BOX_HEIGHT / 2);
    let timer: number | undefined;

    const reveal = () => {
      setPicked({ game: games[target], index });
      confetti({
        particleCount: 90, spread: 80, origin: { y: 0.3 }, ticks: 140,
        zIndex: 10001, disableForReducedMotion: true,
      });
    };

    // Starts further down the pile, so the boxes drop past from above.
    y.set(centre(n * (COPIES - 2) + Math.floor(Math.random() * n)));
    const controls = animate(y, centre(index), {
      duration: reducedMotion ? 0 : SPIN_SECONDS,
      ease: [0.12, 0.72, 0.14, 1],
      onComplete: () => {
        setLanded(index);
        timer = window.setTimeout(reveal, reducedMotion ? 0 : PULL_MS);
      },
    });
    stopRef.current = () => {
      controls.stop();
      window.clearTimeout(timer);
    };
  }, [games, height, y, reducedMotion]);

  useEffect(() => {
    spin();
    return () => stopRef.current?.();
    // Spin once when opened; a data refresh must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height]);

  const sleeve = picked ? boxes[picked.index].sleeve : null;
  const coverUrl = picked ? covers[picked.game.id] : undefined;
  const icon = picked ? getGameIcon(picked.game.name, picked.game.iconUrl) : undefined;
  const stats = picked ? getGameStats(picked.game) : null;
  const links = picked ? gameQuestionLinks(picked.game.name) : null;

  const ink = sleeve?.ink ?? "hsl(var(--foreground))";
  const paper = sleeve?.paper ?? "hsl(var(--background))";
  const glass = { background: sleeve ? `${sleeve.ink}1f` : "transparent", color: ink };
  const tint = (percent: number) => `color-mix(in srgb, ${paper} ${percent}%, hsl(var(--background)))`;
  const actionClass = "flex w-20 flex-col items-center gap-1.5 text-caption font-medium transition-transform active:scale-90";
  const actionIcon = "flex h-11 w-11 items-center justify-center rounded-full";

  return (
    <>
      <button
        type="button"
        onClick={onClose}
        aria-label="Sulge"
        className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition-transform active:scale-90"
      >
        <X className="h-5 w-5" />
      </button>

      {!picked && (
        // as tall as a result, so the sheet does not jump when the pick lands
        <div className="flex h-[min(678px,96dvh)] flex-col">
          <DrawerTitle className="px-16 pb-4 pt-[26px] text-center text-body-sm font-semibold opacity-70">
            Mida järgmisena mängime?
          </DrawerTitle>
          <div
            ref={setViewport}
            aria-hidden
            className="relative min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]"
          >
            {/* the slot that does the picking */}
            <div
              className="absolute inset-x-1.5 top-1/2 -translate-y-1/2 rounded-[18px] border-2 border-foreground/15 bg-foreground/[0.05]"
              style={{ height: BOX_HEIGHT + 18 }}
            />
            <motion.div className="absolute inset-x-4 top-0" style={{ y }}>
              {boxes.map((b, i) => (
                <RollingBox
                  key={i}
                  game={b.game}
                  sleeve={b.sleeve}
                  sway={sway}
                  y={y}
                  offset={height / 2 - (i * STEP + BOX_HEIGHT / 2)}
                  pulled={landed === i}
                />
              ))}
            </motion.div>
          </div>
        </div>
      )}

      {picked && (
      <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain">
        <header className="relative isolate transition-colors duration-500" style={{ background: sleeve ? headerFill(sleeve) : paper, color: ink }}>
          {sleeve && (
            <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-40 mix-blend-overlay [mask-image:linear-gradient(to_bottom,black_70%,transparent)]" style={grainStyle} />
          )}

          <DrawerTitle className="px-16 pt-[26px] text-center text-body-sm font-semibold opacity-70">
            Mida järgmisena mängime?
          </DrawerTitle>

          <div className="relative h-[270px] [perspective:900px]">
            {picked && (
              <motion.div
                key={picked.index}
                className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_55%,rgba(255,255,255,0.28),transparent_62%)]"
                initial={reducedMotion ? false : { rotateY: 90, scale: 0.5, y: 80 }}
                animate={{ rotateY: 0, scale: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 22 }}
              >
                {coverUrl ? (
                  <img src={coverUrl} alt="" className="h-52 w-52 rounded-2xl object-cover shadow-xl" />
                ) : (
                  icon && <img src={icon} alt="" className="h-52 w-52 object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.35)]" />
                )}
              </motion.div>
            )}
          </div>

          <div className={cn("relative px-5 text-center", stats?.rounds ? "pb-5" : "pb-10")}>
            <div>
              <p className="font-heading text-title-xl font-bold leading-snug">{picked?.game.name ?? "\u00a0"}</p>
              <p className="mt-1 text-body-sm opacity-80">
                {!stats || stats.rounds === 0
                  ? "Pole veel tulemusi"
                  : `Mängitud ${stats.rounds}× · viimati ${stats.lastLabel === "Ammu" ? "enne okt 2025" : stats.lastLabel}`}
              </p>

              <Button
                size="lg"
                className="mt-4 w-full hover:opacity-90"
                style={{ background: ink, color: paper }}
                onClick={() => {
                  if (!picked) return;
                  onClose();
                  // Same route as "Alusta mängu" in the game view.
                  navigate(`/timer?game=${encodeURIComponent(picked.game.id)}`);
                }}
              >
                Alusta mängu
              </Button>

              <div className="mt-4 flex justify-center gap-6">
                <button type="button" onClick={spin} className={actionClass}>
                  <span className={actionIcon} style={glass}>
                    <RotateCw className="h-5 w-5" />
                  </span>
                  Uuesti
                </button>
                {[
                  { label: "Reeglid", Icon: BookOpen, href: links?.rules },
                  { label: "Punktid", Icon: Calculator, href: links?.scoring },
                ].map(({ label, Icon, href }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={actionClass}>
                    <span className={actionIcon} style={glass}>
                      <Icon className="h-5 w-5" />
                    </span>
                    {label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </header>

        {picked && stats && stats.rounds > 0 && (
          <div
            className="px-4 pb-8 pt-1"
            style={{ background: `linear-gradient(to bottom, ${paper}, ${tint(55)} 36px, ${tint(18)} 90px, hsl(var(--background)) 160px)` }}
          >
            <motion.section
              className="grid grid-cols-4 rounded-[28px] bg-card/90 p-2 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.3)] backdrop-blur-xl"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              {stats.points.map((p, i) => (
                <div
                  key={p.name}
                  className={cn("flex flex-col items-center gap-1 py-3", i === 0 && p.total > (stats.points[1]?.total ?? 0) && "overflow-hidden rounded-[22px]")}
                  style={i === 0 && p.total > (stats.points[1]?.total ?? 0) ? getPlayerGradientStyle(p.name) : undefined}
                >
                  <span className={cn("font-score text-4xl leading-none tabular-nums", getPlayerTextColor(p.name))}>{p.total}</span>
                  <span className={cn("max-w-full truncate text-caption font-semibold", getPlayerTextColor(p.name))}>{getDisplayName(p.name)}</span>
                </div>
              ))}
            </motion.section>
          </div>
        )}
      </div>
      )}
    </>
  );
};

export default GameSpinner;
