import { motion, useReducedMotion } from "motion/react";
import { useLocation } from "react-router-dom";
import Games from "@/pages/Games";
import Standings from "@/pages/Standings";
import { cn } from "@/lib/utils";

/**
 * Standings and games side by side, sliding like two screens of one strip.
 * Both stay mounted, so a switch has nothing to load and each page keeps its place.
 */
const Pages = () => {
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion();
  const index = pathname === "/games" ? 1 : 0;
  const place = (i: number) => (i === index ? "0%" : i < index ? "-100%" : "100%");

  return (
    <div className="fixed inset-0 overflow-hidden">
      {[Standings, Games].map((Page, i) => (
        <motion.div
          key={i}
          initial={{ x: place(i) }}
          animate={{ x: place(i) }}
          transition={reducedMotion ? { duration: 0 } : { type: "tween", duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          // contained, so anything fixed inside a page travels with it
          className={cn("absolute inset-0 will-change-transform [contain:layout_paint]", i !== index && "pointer-events-none")}
          {...(i !== index && { inert: "", "aria-hidden": true })}
        >
          <Page />
        </motion.div>
      ))}
    </div>
  );
};

export default Pages;
