import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PageHeader from "@/components/PageHeader";
import Games from "@/pages/Games";
import Standings from "@/pages/Standings";
import { cn } from "@/lib/utils";

// built once, so a switch only moves the strips and does not redraw what is on them
const SCREENS = [<Standings />, <Games />];
const PATHS = ["/", "/games"];
/** swipes that begin this close to the left edge belong to iOS (back). */
const EDGE = 24;

/**
 * Standings and games side by side: the page follows the finger and settles on release.
 * Both stay mounted, so a switch has nothing to load and each page keeps its place.
 * The position is one CSS variable (--p, 0 to 1); the settling is a CSS transition, which the
 * phone's compositor runs, so busy scripts cannot make it stutter.
 */
const Pages = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const index = pathname === "/games" ? 1 : 0;
  const root = useRef<HTMLDivElement>(null);
  const indexRef = useRef(index);
  indexRef.current = index;
  const first = useRef(true);

  // a change of page from anywhere (the dots, a link) settles the same way a swipe does
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    root.current?.classList.add("pager-snap");
    document.documentElement.classList.add("pager-snap");
  }, [index]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let g: { x: number; y: number; start: number; mode: "none" | "swipe" | "scroll"; lastX: number; lastT: number; v: number } | null = null;
    const snapClass = (on: boolean) => {
      el.classList.toggle("pager-snap", on);
      document.documentElement.classList.toggle("pager-snap", on);
    };
    // the bar sits outside this element, so its glass thumb reads the position from the page root
    const setP = (p: number) => {
      el.style.setProperty("--p", String(p));
      document.documentElement.style.setProperty("--p", String(p));
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (e.clientX < EDGE) return;
      if ((e.target as HTMLElement).closest("input, textarea, [role=slider], [data-no-swipe]")) return;
      snapClass(false);
      g = { x: e.clientX, y: e.clientY, start: indexRef.current, mode: "none", lastX: e.clientX, lastT: performance.now(), v: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!g) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (g.mode === "none") {
        if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          g.mode = "swipe";
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            // already gone
          }
        } else if (Math.abs(dy) > 10) g.mode = "scroll";
      }
      if (g.mode !== "swipe") return;
      let p = g.start - dx / el.clientWidth;
      // past the first or last page it gives, but only a little
      if (p < 0) p *= 0.35;
      if (p > 1) p = 1 + (p - 1) * 0.35;
      setP(p);
      const now = performance.now();
      g.v = (e.clientX - g.lastX) / (now - g.lastT || 1);
      g.lastX = e.clientX;
      g.lastT = now;
    };
    const up = () => {
      const s = g;
      g = null;
      if (!s || s.mode !== "swipe") return;
      const p = parseFloat(el.style.getPropertyValue("--p")) || 0;
      let target = p > 0.5 ? 1 : 0;
      // a quick flick counts even if it did not get far
      if (Math.abs(s.v) > 0.4) target = s.v < 0 ? 1 : 0;
      el.classList.add("pager-snap");
      document.documentElement.classList.add("pager-snap");
      setP(target);
      if (target !== indexRef.current) navigate(PATHS[target]);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [navigate]);

  // follow the route when it changes without a swipe (the dots, a link)
  useEffect(() => {
    root.current?.style.setProperty("--p", String(index));
    document.documentElement.style.setProperty("--p", String(index));
  }, [index]);

  return (
    <div ref={root} className="fixed inset-0 touch-pan-y overflow-hidden" style={{ ["--p" as string]: index }}>
      {SCREENS.map((screen, i) => (
        <div
          key={i}
          style={{ transform: `translate3d(calc((${i} - var(--p)) * 100%), 0, 0)` }}
          // contained, so anything fixed inside a page travels with it
          className={cn("page-swap absolute inset-0 will-change-transform [contain:layout_paint]", i !== index && "pointer-events-none")}
          {...(i !== index && { inert: "", "aria-hidden": true })}
        >
          {screen}
        </div>
      ))}
      <PageHeader />
    </div>
  );
};

export default Pages;
