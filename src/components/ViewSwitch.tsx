import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export type StandingsView = "race" | "overall";

const VIEWS: [StandingsView, string][] = [
  ["race", "Võidusõit"],
  ["overall", "Üldseis"],
];

const ViewSwitch = ({ view, onChange }: { view: StandingsView; onChange: (view: StandingsView) => void }) => {
  const reducedMotion = useReducedMotion();
  return (
    <div className="shrink-0 p-2">
      <div role="tablist" className="flex rounded-full bg-secondary p-1">
        {VIEWS.map(([key, title]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => onChange(key)}
            className={cn(
              "relative h-10 flex-1 rounded-full text-[15px] font-semibold transition-colors duration-300",
              view === key ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {view === key && (
              <motion.span
                layoutId="standings-view"
                transition={reducedMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                className="absolute inset-0 rounded-full bg-card shadow-sm"
              />
            )}
            <span className="relative">{title}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default ViewSwitch;
