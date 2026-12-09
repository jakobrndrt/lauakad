import { spring } from "@/lib/motion";
import { artFrame } from "@/lib/gameIcons";

/**
 * The launch: clay game pieces shoot up from the bottom, hang around "Head lauakate õhtut!", and when
 * the data is ready they fly into the page dots, which is where the other page lives.
 * Imperative on purpose: it runs before React has anything to show, and only moves transform and opacity.
 * Never holds the app back: the exit starts the moment the app is ready, after a short readable minimum.
 */
export type SplashPlan = "full" | "short";

const PIECES = [
  { slug: "catan", x: 0.2, y: 0.3, r: -8 },
  { slug: "azul", x: 0.8, y: 0.27, r: 7 },
  { slug: "pikoko", x: 0.5, y: 0.12, r: -3 },
  { slug: "carcassonne", x: 0.22, y: 0.74, r: 6 },
  { slug: "splendor", x: 0.8, y: 0.72, r: -6 },
  { slug: "game-of-trains", x: 0.5, y: 0.9, r: 3 },
] as const;

// real milliseconds from the start until the exit may begin; the entrance is slowed to fit
const FULL_MIN_MS = 2800;
const SHORT_MIN_MS = 1800;
const FULL_SPEED = 1;
const VEIL =
  "radial-gradient(90% 40% at 80% 30%, #ffe3a8, transparent 70%), radial-gradient(100% 45% at 20% 60%, #ffc4bb, transparent 70%), hsl(35 35% 96%)";

interface State {
  x?: number;
  y?: number;
  r?: number;
  s?: number;
}
const tf = (s: State) => `translate(${s.x ?? 0}px, ${s.y ?? 0}px) rotate(${s.r ?? 0}deg) scale(${s.s ?? 1})`;
const lerp = (a: State, b: State, p: number): State => ({
  x: (a.x ?? 0) + ((b.x ?? 0) - (a.x ?? 0)) * p,
  y: (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * p,
  r: (a.r ?? 0) + ((b.r ?? 0) - (a.r ?? 0)) * p,
  s: (a.s ?? 1) + ((b.s ?? 1) - (a.s ?? 1)) * p,
});

/** progress of a spring from 0 to 1 (mass 1), sampled for keyframes; the same maths motion uses */
const curves = new Map<string, { p: number[]; ms: number }>();
const curve = (name: keyof typeof spring) => {
  let c = curves.get(name);
  if (c) return c;
  const { stiffness: k, damping: d } = spring[name];
  const w0 = Math.sqrt(k);
  const z = d / (2 * w0);
  const wd = w0 * Math.sqrt(1 - z * z);
  const f = (t: number) => 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ((z * w0) / wd) * Math.sin(wd * t));
  let settle = 0;
  for (let t = 0; t < 3; t += 1 / 120) if (Math.abs(1 - f(t)) > 0.003) settle = t;
  const secs = settle + 0.05;
  const n = Math.max(12, Math.round(secs * 60));
  c = { p: Array.from({ length: n + 1 }, (_, i) => f((secs * i) / n)), ms: secs * 1000 };
  curves.set(name, c);
  return c;
};

const el = (parent: HTMLElement, css: Partial<CSSStyleDeclaration>, cls = "") => {
  const d = document.createElement("div");
  d.className = cls;
  Object.assign(d.style, css);
  parent.appendChild(d);
  return d;
};

export const startSplash = (host: HTMLElement, plan: SplashPlan, onDone: () => void) => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const speed = plan === "short" ? 1 : FULL_SPEED;
  const minMs = plan === "short" ? SHORT_MIN_MS : FULL_MIN_MS;
  const t0 = performance.now();
  const anims: Animation[] = [];
  const timers: number[] = [];
  let cancelled = false;
  let isReady = false;
  let exited = false;

  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(() => !cancelled && fn(), Math.max(0, ms)));
  const play = (target: HTMLElement, frames: Keyframe[], duration: number, delay = 0, extra: KeyframeAnimationOptions = {}) => {
    const a = target.animate(frames, { fill: "both", duration: duration / speed, delay: delay / speed, ...extra });
    anims.push(a);
    return a;
  };
  const flyTo = (target: HTMLElement, from: State, to: State, name: keyof typeof spring, delay: number, fadeIn: boolean, fadeOutEnd = false) => {
    const c = curve(name);
    const frames = c.p.map((p, i, all) => {
      const last = i / (all.length - 1);
      return {
        transform: tf(lerp(from, to, p)),
        opacity: fadeOutEnd ? (last > 0.8 ? Math.max(0, 1 - (last - 0.8) * 5) : 1) : fadeIn ? Math.min(1, p * 2.2) : 1,
        offset: last,
      };
    });
    play(target, frames, c.ms, delay, { easing: "linear" });
    return (delay + c.ms) / speed;
  };

  const w = Math.min(host.clientWidth || window.innerWidth, 480);
  const h = host.clientHeight || window.innerHeight;
  const left = ((host.clientWidth || window.innerWidth) - w) / 2;
  const size = Math.max(92, Math.min(144, w * 0.34));
  // on tall phones the pieces stay close to the greeting instead of hugging the edges
  const stageH = Math.min(h, w * 1.75);
  const top = (h - stageH) / 2;

  const veil = el(host, { position: "absolute", inset: "0", background: VEIL });
  const stage = el(host, { position: "absolute", left: `${left}px`, top: "0", width: `${w}px`, height: `${h}px` });

  const pieces = PIECES.map((p) => {
    const box = el(stage, {
      position: "absolute",
      left: `${p.x * w - size / 2}px`,
      top: `${top + p.y * stageH - size / 2}px`,
      width: `${size}px`,
      height: `${size}px`,
      willChange: "transform, opacity",
      opacity: "0",
    });
    const img = document.createElement("img");
    img.src = artFrame(p.slug, 12);
    img.alt = "";
    img.draggable = false;
    Object.assign(img.style, { display: "block", width: "100%", height: "100%", filter: "drop-shadow(0 14px 12px rgba(60,35,10,.18))" });
    box.appendChild(img);
    return { p, box, img, cx: p.x * w, cy: top + p.y * stageH };
  });

  let greeting: HTMLElement | null = null;
  {
    greeting = el(stage, {
      position: "absolute", left: "0", right: "0", top: `${h * 0.5}px`, transform: "translateY(-50%)", textAlign: "center",
      fontSize: `${Math.max(26, Math.min(40, w * 0.105))}px`, lineHeight: "1.18", letterSpacing: "-0.01em",
    }, "font-heading font-bold text-foreground");
    const words = ["Head", "lauakate", "õhtut!"];
    words.forEach((word, i) => {
      const s = document.createElement("span");
      s.textContent = word;
      Object.assign(s.style, { display: "inline-block", marginRight: i === 0 ? "0.28em" : "0", opacity: "0" });
      greeting!.appendChild(s);
      if (i === 1) greeting!.appendChild(document.createElement("br"));
      if (reduced) play(s, [{ opacity: 0 }, { opacity: 1 }], 250);
      else flyTo(s, { y: 40, s: 0.6, r: i === 1 ? 4 : -4 }, { y: 0, s: 1, r: 0 }, "launchSoft", 120 + i * 90, true);
    });
  }

  // entrance
  if (reduced) {
    pieces.forEach(({ box }) => play(box, [{ opacity: 0 }, { opacity: 1 }], 250));
  } else {
    pieces.forEach(({ p, box, img, cx, cy }, i) => {
      flyTo(box, { x: (w / 2 - cx) * 0.45, y: h - cy + size, r: p.r - 28, s: 0.7 }, { r: p.r }, "launch", i * 60, true);
      play(img, [{ transform: "translateY(0)" }, { transform: "translateY(-7px)" }, { transform: "translateY(0)" }], 2200, 900 + i * 180, { iterations: Infinity, easing: "ease-in-out", direction: "normal" });
    });
  }

  const finish = () => {
    if (cancelled) return;
    host.style.pointerEvents = "none";
    onDone();
  };

  const exit = () => {
    if (exited || cancelled) return;
    exited = true;
    host.style.pointerEvents = "none";
    if (greeting) play(greeting, [{ opacity: 1, transform: "translateY(-50%)" }, { opacity: 0, transform: "translateY(calc(-50% - 18px))" }], 220, 0, { easing: "ease-out" });
    if (reduced) {
      play(stage, [{ opacity: 1 }, { opacity: 0 }], 250);
      play(veil, [{ opacity: 1 }, { opacity: 0 }], 250);
      later(260, finish);
      return;
    }
    const dots = document.querySelector<HTMLElement>("[data-launch-target]");
    const rect = dots?.getBoundingClientRect();
    let end = 0;
    pieces.forEach(({ p, box, img, cx, cy }, i) => {
      // a little happy hop, then off they go
      play(img, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-16px) scale(1.07)", offset: 0.5 }, { transform: "translateY(0) scale(1)" }], 280, i * 40, { easing: "ease-out" });
      const delay = 240 + i * 50;
      if (rect && rect.width > 0) {
        // into the page dots: the other page lives there
        const tx = rect.left + rect.width / 2 - left - cx;
        const ty = rect.top + rect.height / 2 - cy;
        const landed = flyTo(box, { r: p.r }, { x: tx, y: ty, r: 0, s: 0.06 }, "launchSoft", delay, false, true);
        end = Math.max(end, landed);
        later(landed - 120, () => dots!.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" }));
      } else {
        // nowhere to land: drop out of the bottom
        const drop = h - cy + size + 30;
        play(box, [
          { transform: tf({ r: p.r }), easing: "cubic-bezier(.3,.7,.4,1)" },
          { transform: tf({ y: -16, r: p.r + 4 }), offset: 0.22, easing: "cubic-bezier(.55,0,.95,.6)" },
          { transform: tf({ y: drop, r: p.r - 10 }) },
        ], 620, (PIECES.length - 1 - i) * 45);
        end = Math.max(end, (620 + (PIECES.length - 1) * 45) / speed);
      }
    });
    play(veil, [{ opacity: 1 }, { opacity: 0 }], 380, 200, { easing: "ease-out" });
    later(Math.max(end, 600 / speed) + 60, finish);
  };

  const tryExit = () => {
    if (!isReady || exited) return;
    later(minMs - (performance.now() - t0), exit);
  };

  return {
    ready() {
      isReady = true;
      tryExit();
    },
    cancel() {
      cancelled = true;
      timers.forEach(clearTimeout);
      anims.forEach((a) => a.cancel());
    },
  };
};
