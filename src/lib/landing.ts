import { dur, ease } from "@/lib/motion";

export interface Chip {
  name: string;
  label: string;
  /** player colour, as a css colour */
  color: string;
}

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * "Points land": each +N chip lifts off the choice it was tapped on and arcs into that
 * player's total, which then pops. Best place first, 90 ms apart. Copies are flown, the real
 * elements never move, so a missing target (or reduced motion) just skips it.
 */
export const pointsLand = (chips: Chip[], startAfterMs = 180) => {
  if (reduced()) return;
  const from = new Map<string, DOMRect>();
  for (const c of chips) {
    const el = document.querySelector<HTMLElement>(`[data-pick="${CSS.escape(c.name)}"]`);
    if (el) from.set(c.name, el.getBoundingClientRect());
  }
  chips.forEach((chip, i) => {
    const a = from.get(chip.name);
    if (!a) return;
    window.setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-total="${CSS.escape(chip.name)}"]`);
      if (!target) return;
      const b = target.getBoundingClientRect();
      if (b.bottom < 0 || b.top > window.innerHeight) return;
      const el = document.createElement("div");
      el.textContent = chip.label;
      el.setAttribute("aria-hidden", "true");
      Object.assign(el.style, {
        position: "fixed", left: "0", top: "0", zIndex: "10002", pointerEvents: "none", willChange: "transform, opacity",
        padding: "4px 12px", borderRadius: "999px", background: chip.color, color: "#fff",
        font: "700 18px/1.2 var(--font-score, inherit)", boxShadow: "0 8px 18px -6px rgba(0,0,0,.35)",
      });
      document.body.appendChild(el);
      const w = 44, h = 28;
      const sx = a.left + a.width / 2 - w / 2, sy = a.top + a.height / 2 - h / 2;
      const ex = b.left + b.width / 2 - w / 2, ey = b.top + b.height / 2 - h / 2;
      const cx = (sx + ex) / 2, cy = Math.min(sy, ey) - 70; // control point of the arc
      const steps = 24;
      const frames: Keyframe[] = Array.from({ length: steps + 1 }, (_, k) => {
        const t = k / steps;
        const x = (1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t ** 2 * ex;
        const y = (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t ** 2 * ey;
        const s = 1 + 0.22 * Math.sin(Math.PI * Math.min(1, t * 1.2));
        return { transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: t > 0.9 ? 1 - (t - 0.9) * 10 : 1, offset: t };
      });
      const flight = el.animate(frames, { duration: 620, easing: `cubic-bezier(${ease.out.join(",")})`, fill: "forwards" });
      flight.onfinish = () => {
        el.remove();
        target.animate(
          [{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.35 }, { transform: "scale(0.97)", offset: 0.7 }, { transform: "scale(1)" }],
          { duration: dur.reward * 1000 * 0.5, easing: "ease-out" },
        );
      };
    }, startAfterMs + i * 90);
  });
};
