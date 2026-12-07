import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { spring } from "@/lib/motion";

interface Props<T> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** one option per row, for longer labels */
  stacked?: boolean;
}

/** Big pills, one of which is on. */
const Segmented = <T extends string | number>({ label, options, value, onChange, stacked }: Props<T>) => {
  const id = useId();
  const reducedMotion = useReducedMotion();
  return (
    <section>
      <h3 className="mb-2 px-1 font-sans text-body-sm text-muted-foreground">{label}</h3>
      <div role="radiogroup" aria-label={label} className={cn("flex bg-foreground/[0.07] p-1", stacked ? "flex-col rounded-[28px]" : "rounded-full")}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative h-12 rounded-full text-body font-semibold transition-colors",
              !stacked && "flex-1",
              value === option.value ? "text-background" : "text-foreground",
            )}
          >
            {value === option.value && (
              <motion.span
                layoutId={id}
                transition={reducedMotion ? { duration: 0 } : spring.soft}
                className="absolute inset-0 rounded-full bg-foreground"
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
};

export default Segmented;
