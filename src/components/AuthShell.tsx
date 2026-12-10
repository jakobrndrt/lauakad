import { type ReactNode } from "react";
import { motion } from "motion/react";
import LazyBackground from "./LazyBackground";

export const fieldClass =
  "h-12 w-full rounded-2xl bg-foreground/[0.07] px-4 text-body [font-size:16px] outline-none placeholder:text-muted-foreground/70 focus:ring-2 focus:ring-foreground/30";

/** The calm frame around every screen before the app proper: the background, the name, one card of content. */
const AuthShell = ({ title = "Lauakad", subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) => (
  <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden p-6">
    <LazyBackground />
    <motion.div
      className="relative w-full max-w-sm space-y-8"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="space-y-2 text-center">
        <h1 className="font-heading text-5xl tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="text-body text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </motion.div>
  </div>
);

export default AuthShell;
