import { useEffect, useRef } from "react";
import { ART_FRAMES, ART_FRONT, ART_STEP_DEG, artFrame } from "@/lib/gameIcons";

const MAX = ART_FRONT * ART_STEP_DEG;
const DEG_PER_PX = 0.4;
/** time for the picture to fly in from its box before it starts to move */
const LANDING_MS = 450;

/** A game's picture that sways when its sheet opens and can be turned sideways with a finger. */
const SpinPicture = ({ slug, className }: { slug: string; className?: string }) => {
  const img = useRef<HTMLImageElement>(null);
  const yaw = useRef(0);
  const raf = useRef(0);
  const ready = useRef(false);
  const touch = useRef<{ x: number; y: number; yaw: number; turning: boolean } | null>(null);

  const show = (deg: number) => {
    yaw.current = Math.max(-MAX, Math.min(MAX, deg));
    const next = artFrame(slug, Math.round(yaw.current / ART_STEP_DEG) + ART_FRONT);
    if (img.current && img.current.getAttribute("src") !== next) img.current.src = next;
  };

  /** runs an angle over time, ending at the front view */
  const play = (angle: (seconds: number) => number, length: number) => {
    cancelAnimationFrame(raf.current);
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      const t = (now - start) / 1000;
      show(t < length ? angle(t) : 0);
      if (t < length) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    let alive = true;
    ready.current = false;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frames = Array.from({ length: ART_FRAMES }, (_, i) => {
      const frame = new Image();
      frame.src = artFrame(slug, i);
      return frame.decode();
    });
    // if any angle fails to load, the picture simply stays still
    Promise.all([...frames, new Promise<void>((done) => setTimeout(done, LANDING_MS))]).then(
      () => {
        if (!alive) return;
        ready.current = true;
        if (!still && !touch.current) play((t) => -44 * Math.sin(2 * Math.PI * 0.75 * t) * Math.exp(-1.35 * t), 2.7);
      },
      () => {},
    );
    return () => {
      alive = false;
      cancelAnimationFrame(raf.current);
    };
  }, [slug]);

  const release = () => {
    const turned = touch.current?.turning;
    touch.current = null;
    if (!turned) return;
    const from = yaw.current;
    play((t) => from * Math.cos(2 * Math.PI * 1.1 * t) * Math.exp(-4 * t), 1.1);
  };

  return (
    <img
      ref={img}
      data-flight-target="icon"
      src={artFrame(slug, ART_FRONT)}
      alt=""
      draggable={false}
      className={className}
      style={{ touchAction: "pan-y", WebkitTouchCallout: "none", userSelect: "none", WebkitUserSelect: "none" }}
      onPointerDown={(e) => {
        touch.current = { x: e.clientX, y: e.clientY, yaw: yaw.current, turning: false };
      }}
      onPointerMove={(e) => {
        const t = touch.current;
        if (!t || !ready.current) return;
        const dx = e.clientX - t.x;
        // only a sideways drag turns the picture; a downward one still closes the sheet
        if (!t.turning) {
          if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - t.y)) return;
          cancelAnimationFrame(raf.current);
          t.turning = true;
          t.x = e.clientX;
          t.yaw = yaw.current;
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        e.stopPropagation();
        show(t.yaw + dx * DEG_PER_PX);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    />
  );
};

export default SpinPicture;
