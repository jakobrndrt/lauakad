import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion } from "motion/react";
import { supabase } from "@/integrations/supabase/client";
import { GAME_ICONS } from "@/lib/gameIcons";
import AnimatedBackground from "./AnimatedBackground";
import { spring } from "@/lib/motion";

interface PinLoginProps {
  onSuccess: () => void;
}

const SHARED_EMAIL = "lauakad@shared.local";
// Supabase requires passwords of at least 6 characters.
const PIN_LENGTH = 6;

type FloatingIcon = {
  src: string;
  size: number;
  rotate: number;
  delay: number;
  top?: string;
  left?: string;
  right?: string;
  bottom?: string;
};

// Keep illustrations only in the top section so the keyboard can cover the lower area.
const POSITIONS: Omit<FloatingIcon, "src">[] = [
  { top: "5%", left: "8%", size: 60, rotate: -14, delay: 0.0 },
  { top: "4%", left: "43%", size: 44, rotate: -6, delay: 0.15 },
  { top: "16%", left: "5%", size: 52, rotate: 14, delay: 0.3 },
  { top: "11%", left: "68%", size: 48, rotate: -10, delay: 0.45 },
  { top: "24%", left: "16%", size: 54, rotate: 8, delay: 0.6 },
  { top: "26%", left: "76%", size: 46, rotate: -14, delay: 0.75 },
];

const PinLogin = ({ onSuccess }: PinLoginProps) => {
  const [pin, setPin] = useState("");
  const [isShaking, setIsShaking] = useState(false);
  const [problem, setProblem] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  const focusInput = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;

    input.focus();
    input.setSelectionRange(pin.length, pin.length);
    setIsInputFocused(true);
  }, [pin.length]);

  useEffect(() => {
    // Give mobile browsers multiple on-screen focus attempts.
    focusInput();

    const frameId = window.requestAnimationFrame(focusInput);
    const timeoutIds = [120, 320, 700].map((delay) => window.setTimeout(focusInput, delay));

    return () => {
      window.cancelAnimationFrame(frameId);
      timeoutIds.forEach((timeoutId) => window.clearTimeout(timeoutId));
    };
  }, [focusInput]);

  const floatingIcons: FloatingIcon[] = useMemo(() => {
    const urls = Object.values(GAME_ICONS);
    return POSITIONS.map((pos, i) => ({ ...pos, src: urls[i] }));
  }, []);

  useEffect(() => {
    if (pin.length === PIN_LENGTH && !isVerifying) {
      setIsVerifying(true);
      (async () => {
        const { error } = await supabase.auth.signInWithPassword({
          email: SHARED_EMAIL,
          password: pin,
        });
        if (!error) {
          setTimeout(() => {
            onSuccess();
            setIsVerifying(false);
          }, 80);
        } else {
          // no status means the request never got an answer
          setProblem(error.status ? "Vale PIN. Proovi uuesti." : "Ei saanud ühendust. Proovi uuesti.");
          setIsShaking(true);
          setTimeout(() => {
            setIsShaking(false);
            setPin("");
            setIsVerifying(false);
            inputRef.current?.focus();
          }, 500);
        }
      })();
    }
  }, [pin, onSuccess, isVerifying]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH);
    setPin(digits);
    if (digits) setProblem("");
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center p-6 overflow-hidden">
      <AnimatedBackground />

      {/* Floating game illustrations */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[38vh] pointer-events-none overflow-hidden">
        {floatingIcons.map((icon, i) => (
          <motion.img
            key={i}
            src={icon.src}
            alt=""
            style={{
              position: "absolute",
              top: icon.top,
              left: icon.left,
              right: icon.right,
              bottom: icon.bottom,
              width: icon.size,
              height: icon.size,
            }}
            initial={{ opacity: 0, scale: 0.6, rotate: icon.rotate }}
            animate={{
              opacity: 0.85,
              scale: 1,
              rotate: [icon.rotate, icon.rotate + 6, icon.rotate - 4, icon.rotate],
              y: [0, -10, 6, 0],
            }}
            transition={{
              opacity: { duration: 0.8, delay: icon.delay },
              scale: { duration: 0.8, delay: icon.delay, ease: [0.16, 1, 0.3, 1] },
              rotate: { duration: 12, repeat: Infinity, ease: "easeInOut", delay: icon.delay },
              y: { duration: 10, repeat: Infinity, ease: "easeInOut", delay: icon.delay },
            }}
            className="object-contain"
          />
        ))}
      </div>

      <motion.div
        className="relative w-full max-w-sm space-y-12"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        onPointerDown={focusInput}
      >
        {/* Title */}
        <div className="text-center space-y-3">
          <h1 className="font-heading text-6xl text-foreground tracking-tight">
            Lauakad
          </h1>
          <p className="text-muted-foreground text-body-sm">Sisesta PIN-kood</p>
        </div>

        {/* PIN slots — tapping anywhere refocuses input */}
        <motion.div
          onClick={focusInput}
          onTouchStart={focusInput}
          className="relative flex justify-center gap-2 cursor-text"
          animate={isShaking ? { x: [0, -10, 10, -10, 10, 0] } : {}}
          transition={{ duration: 0.4 }}
        >
          <input
            ref={inputRef}
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            autoFocus
            enterKeyHint="done"
            autoComplete="one-time-code"
            name="pin"
            maxLength={PIN_LENGTH}
            value={pin}
            onChange={handleChange}
            onFocus={() => setIsInputFocused(true)}
            onBlur={() => setIsInputFocused(false)}
            disabled={isVerifying}
            aria-label="PIN-kood"
            className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent opacity-0 [font-size:16px]"
          />

          {Array.from({ length: PIN_LENGTH }, (_, index) => {
            const filled = pin.length > index;
            const active = isInputFocused && pin.length === index && !isVerifying;
            return (
              <motion.div
                key={index}
                animate={{ scale: filled ? 1 : 0.96 }}
                transition={spring.bouncy}
                className={`ios-card w-12 h-16 flex items-center justify-center text-3xl font-heading text-foreground transition-all duration-200 ${
                  problem ? "ring-2 ring-destructive/50" : active ? "ring-2 ring-foreground/40" : ""
                }`}
              >
                {filled ? "•" : ""}
              </motion.div>
            );
          })}
        </motion.div>

        <p role="alert" className="!mt-4 min-h-6 text-center text-body font-bold text-destructive">
          {problem}
        </p>

        {/* Hint */}
        <p className="!mt-3 text-center text-caption text-muted-foreground/70">
          Küsi PIN-koodi mängijatelt
        </p>
      </motion.div>
    </div>
  );
};

export default PinLogin;
