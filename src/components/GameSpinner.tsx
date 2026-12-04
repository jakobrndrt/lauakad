import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { Dices, RotateCw, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import confetti from "canvas-confetti";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { getPlayerSlot, type Game } from "@/data/gamesData";
import { getGameIcon } from "@/lib/gameIcons";
import { getGameStats } from "@/lib/gameStats";
import { getDisplayName } from "@/lib/playerNames";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  games: Game[];
}

const SPIN_SECONDS = 4.2;
const GAP = 3;
const COPIES = 7;
// [background, ink] pairs for the record sleeves
const SLEEVES = [
  ["#c8553d", "#fff4e6"], ["#2f6f73", "#eaf7f4"], ["#e3a63b", "#33210a"], ["#3d4f8f", "#eef0ff"],
  ["#efe3cc", "#3a2c1a"], ["#7b3f61", "#ffeef6"], ["#5b7f3b", "#f3fbe9"], ["#222222", "#f3d9a4"],
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const GameSpinner = ({ open, onOpenChange, games }: Props) => (
  <Drawer open={open} onOpenChange={onOpenChange}>
    <DrawerContent className="h-[94dvh]" aria-describedby={undefined}>
      <DrawerHeader className="pb-2">
        <DrawerTitle className="flex items-center justify-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          Mida järgmisena mängime?
        </DrawerTitle>
      </DrawerHeader>
      <Shelf games={games} onClose={() => onOpenChange(false)} />
    </DrawerContent>
  </Drawer>
);

const Shelf = ({ games, onClose }: { games: Game[]; onClose: () => void }) => {
  const [picked, setPicked] = useState<{ game: Game; index: number } | null>(null);
  const [width, setWidth] = useState(0);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const x = useMotionValue(0);
  const stopRef = useRef<() => void>();
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();

  const setViewport = useCallback((node: HTMLDivElement | null) => {
    viewportRef.current = node;
    if (node) setWidth(node.clientWidth);
  }, []);

  // The collection, repeated so there is plenty to scroll past.
  const spines = useMemo(() => {
    let left = 0;
    return Array.from({ length: games.length * COPIES }, (_, i) => {
      const game = games[i % games.length];
      const h = hash(game.name);
      const spine = {
        game,
        left,
        width: 38 + (h % 5) * 4,
        height: 144 + ((h >> 3) % 4) * 6,
        sleeve: SLEEVES[(i % games.length) % SLEEVES.length],
      };
      left += spine.width + GAP;
      return spine;
    });
  }, [games]);

  const spin = useCallback(() => {
    if (!games.length || !width) return;
    stopRef.current?.();
    setPicked(null);
    const n = games.length;
    const target = Math.floor(Math.random() * n);
    const index = n * (COPIES - 2) + target;
    const centre = (i: number) => width / 2 - (spines[i].left + spines[i].width / 2);

    x.set(centre(n + Math.floor(Math.random() * n)));
    const controls = animate(x, centre(index), {
      duration: reducedMotion ? 0 : SPIN_SECONDS,
      ease: [0.12, 0.72, 0.14, 1],
      onComplete: () => {
        setPicked({ game: games[target], index });
        confetti({
          particleCount: 90, spread: 80, origin: { y: 0.35 }, ticks: 140,
          zIndex: 10001, disableForReducedMotion: true,
        });
      },
    });
    stopRef.current = () => controls.stop();
  }, [games, spines, width, x, reducedMotion]);

  useEffect(() => {
    spin();
    return () => stopRef.current?.();
    // Spin once when opened; a data refresh must not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const sleeve = picked ? spines[picked.index].sleeve : SLEEVES[0];
  const icon = picked ? getGameIcon(picked.game.name, picked.game.iconUrl) : undefined;
  const stats = picked ? getGameStats(picked.game) : null;
  const top = stats?.points[0]?.total || 1;

  return (
    <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4">
      {/* Pulled-out cover */}
      <div className="flex h-[188px] items-end justify-center [perspective:900px]">
        {picked ? (
          <motion.div
            key={picked.index}
            className="flex h-[180px] w-[180px] flex-col items-center justify-between rounded-lg p-4 shadow-xl"
            style={{ background: sleeve[0], color: sleeve[1] }}
            initial={reducedMotion ? false : { y: 160, rotateY: 88, scale: 0.55 }}
            animate={{ y: 0, rotateY: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 90, damping: 15 }}
          >
            <div className="flex flex-1 items-center">
              {icon && <img src={icon} alt="" className="h-24 w-24 object-contain drop-shadow-lg" />}
            </div>
            <p className="w-full break-words text-center font-heading text-lg font-bold leading-tight">
              {picked.game.name}
            </p>
          </motion.div>
        ) : (
          <p className="mb-16 animate-pulse text-sm text-muted-foreground">Sobran riiulis…</p>
        )}
      </div>

      {/* Shelf of spines */}
      <div ref={setViewport} aria-hidden className="relative -mx-4 mt-2 h-[174px] overflow-hidden">
        <motion.div className="absolute bottom-3 left-0 flex items-end" style={{ x, gap: GAP }}>
          {spines.map((s, i) => {
            const spineIcon = getGameIcon(s.game.name, s.game.iconUrl);
            return (
              <div
                key={i}
                className="flex shrink-0 flex-col items-center justify-between rounded-[3px] py-2 shadow-[inset_-3px_0_6px_rgba(0,0,0,0.3),inset_2px_0_2px_rgba(255,255,255,0.2)] transition-opacity"
                style={{
                  width: s.width, height: s.height, background: s.sleeve[0], color: s.sleeve[1],
                  opacity: picked?.index === i ? 0 : 1,
                }}
              >
                <span className="max-h-[80%] overflow-hidden whitespace-nowrap text-[11px] font-semibold [writing-mode:vertical-rl]">
                  {s.game.name}
                </span>
                {spineIcon && <img src={spineIcon} alt="" className="h-6 w-6 object-contain" />}
              </div>
            );
          })}
        </motion.div>
        <div className="absolute inset-x-4 bottom-1 h-2 rounded-full bg-muted" />
        <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-background to-transparent" />
        <div className="absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent" />
      </div>

      {/* Stats */}
      <div className="mt-3 pb-2">
        {stats && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl border border-border bg-card px-4 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Mängitud</p>
                <p className="font-heading text-2xl font-bold">{stats.rounds}×</p>
              </div>
              <div className="rounded-2xl border border-border bg-card px-4 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Viimati</p>
                <p className="font-heading text-base font-bold leading-6">{stats.lastLabel}</p>
                <p className="text-[11px] text-muted-foreground">{stats.agoLabel}</p>
              </div>
            </div>
            {stats.rounds > 0 && (
              <div className="mt-2 space-y-1 rounded-2xl border border-border bg-card px-4 py-2.5">
                {stats.points.map((p, i) => (
                  <div key={p.name} className="flex items-center gap-3 text-sm">
                    <span className="w-16 truncate">{getDisplayName(p.name)}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ background: `hsl(var(--p-${getPlayerSlot(p.name)}-main))` }}
                        initial={{ width: 0 }}
                        animate={{ width: `${(p.total / top) * 100}%` }}
                        transition={{ delay: 0.6 + i * 0.08, duration: 0.6 }}
                      />
                    </div>
                    <span className="w-7 text-right font-semibold tabular-nums">{p.total}</span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </div>

      </div>

      <div className="space-y-2 p-4">
        <Button
          variant="success"
          className="w-full"
          disabled={!picked}
          onClick={() => {
            if (!picked) return;
            onClose();
            // Same route as "Alusta mängu" on a game card.
            navigate(`/timer?game=${encodeURIComponent(picked.game.id)}`);
          }}
        >
          <Dices className="mr-1.5 h-4 w-4" />
          Alusta mängu
        </Button>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Sulge
          </Button>
          <Button variant="outline" className="flex-1" onClick={spin} disabled={!picked}>
            <RotateCw className="mr-1.5 h-4 w-4" />
            Keeruta uuesti
          </Button>
        </div>
      </div>
    </div>
  );
};

export default GameSpinner;
