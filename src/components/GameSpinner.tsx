import { useEffect, useRef, useState } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "motion/react";
import { RotateCw, X, Sparkles } from "lucide-react";
import type { Game } from "@/data/gamesData";
import confetti from "canvas-confetti";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  games: Game[];
}

const SPIN_DURATION = 3200;

const GameSpinner = ({ open, onOpenChange, games }: Props) => {
  const [phase, setPhase] = useState<"idle" | "spinning" | "result">("idle");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [winner, setWinner] = useState<Game | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const startSpin = () => {
    if (games.length === 0) return;
    clearTimers();
    setPhase("spinning");
    setWinner(null);
    const startTime = performance.now();
    const targetIndex = Math.floor(Math.random() * games.length);
    let i = Math.floor(Math.random() * games.length);

    const tick = () => {
      const elapsed = performance.now() - startTime;
      const t = Math.min(elapsed / SPIN_DURATION, 1);
      // ease-out cubic — delay grows as t -> 1
      const eased = 1 - Math.pow(1 - t, 3);
      const delay = 45 + eased * 360;
      i = (i + 1) % games.length;
      setCurrentIndex(i);
      if (t >= 1) {
        setCurrentIndex(targetIndex);
        setWinner(games[targetIndex]);
        setPhase("result");
        confetti({
          particleCount: 130,
          spread: 85,
          origin: { y: 0.55 },
          ticks: 150,
          gravity: 1.2,
          scalar: 0.95,
          disableForReducedMotion: true,
        });
        return;
      }
      timeoutRef.current = window.setTimeout(tick, delay);
    };
    timeoutRef.current = window.setTimeout(tick, 45);
  };

  useEffect(() => {
    if (open) {
      startSpin();
    } else {
      clearTimers();
      setPhase("idle");
      setWinner(null);
    }
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const displayGame = winner || games[currentIndex];

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[90vh]">
        <DrawerHeader>
          <DrawerTitle className="text-center flex items-center justify-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            Mida järgmisena mängime?
          </DrawerTitle>
        </DrawerHeader>
        <div className="px-5 pb-8">
          <div className="relative mx-auto w-full max-w-sm aspect-square rounded-3xl overflow-hidden bg-gradient-to-br from-primary/15 via-secondary to-primary/5 border border-border/60 flex items-center justify-center">
            {/* rotating dashed ring */}
            <motion.div
              aria-hidden
              className="absolute inset-4 rounded-full border-2 border-dashed border-primary/30"
              animate={{ rotate: phase === "spinning" ? 360 : 0 }}
              transition={{
                repeat: phase === "spinning" ? Infinity : 0,
                duration: 2.4,
                ease: "linear",
              }}
            />
            {/* counter-rotating inner ring */}
            <motion.div
              aria-hidden
              className="absolute inset-10 rounded-full border border-primary/25"
              animate={{ rotate: phase === "spinning" ? -360 : 0 }}
              transition={{
                repeat: phase === "spinning" ? Infinity : 0,
                duration: 3.6,
                ease: "linear",
              }}
            />

            {/* soft pulsing glow */}
            <motion.div
              aria-hidden
              className="absolute w-44 h-44 rounded-full bg-primary/25 blur-3xl"
              animate={{
                scale: phase === "result" ? [1, 1.3, 1.1] : [1, 1.15, 1],
                opacity: phase === "result" ? 0.85 : 0.55,
              }}
              transition={{ repeat: Infinity, duration: 1.8, ease: "easeInOut" }}
            />

            {/* floating sparkles */}
            {phase === "result" && (
              <>
                {[0, 1, 2, 3].map((k) => (
                  <motion.div
                    key={k}
                    aria-hidden
                    className="absolute text-primary"
                    initial={{
                      opacity: 0,
                      x: 0,
                      y: 0,
                      scale: 0.5,
                    }}
                    animate={{
                      opacity: [0, 1, 0],
                      x: [0, (k % 2 === 0 ? 1 : -1) * (60 + k * 15)],
                      y: [0, -80 - k * 10],
                      scale: [0.5, 1, 0.6],
                      rotate: [0, 180],
                    }}
                    transition={{ duration: 1.6, delay: k * 0.15, ease: "easeOut" }}
                  >
                    <Sparkles className="w-5 h-5" />
                  </motion.div>
                ))}
              </>
            )}

            <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
              <AnimatePresence mode="popLayout">
                <motion.div
                  key={(displayGame?.id || "empty") + "-" + phase}
                  initial={{ opacity: 0, y: 10, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.92 }}
                  transition={{
                    duration: phase === "spinning" ? 0.14 : 0.55,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="flex flex-col items-center gap-3"
                >
                  {displayGame?.iconUrl && (
                    <img
                      src={displayGame.iconUrl}
                      alt=""
                      className="w-16 h-16 object-contain drop-shadow-md"
                    />
                  )}
                  <div className="font-heading text-3xl leading-tight text-foreground max-w-[240px] break-words">
                    {displayGame?.name || "…"}
                  </div>
                  {phase === "result" && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.25 }}
                      className="text-[11px] uppercase tracking-[0.22em] text-primary font-semibold"
                    >
                      Mängime seda!
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex gap-2 mt-6">
            <Button
              variant="outline"
              className="flex-1 h-12 rounded-xl"
              onClick={() => onOpenChange(false)}
            >
              <X className="w-4 h-4 mr-1.5" />
              Sulge
            </Button>
            <Button
              variant="success"
              className="flex-1 h-12 rounded-xl"
              onClick={startSpin}
              disabled={phase === "spinning" || games.length === 0}
            >
              <RotateCw
                className={`w-4 h-4 mr-1.5 ${phase === "spinning" ? "animate-spin" : ""}`}
              />
              Keeruta uuesti
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
};

export default GameSpinner;
