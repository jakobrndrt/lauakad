import { motion, useTransform, type MotionValue } from "motion/react";

// each layer blurs more and reaches less far down, which reads as one blur growing towards the top
const BLURS = [
  { px: 1.5, to: 100 },
  { px: 4, to: 70 },
  { px: 9, to: 45 },
];

/**
 * Lets a scrolling list melt into the status bar above it instead of being cut off at a hard line.
 * Hidden at the very top, so it never softens the heading.
 */
const TopFade = ({ scrollY }: { scrollY: MotionValue<number> }) => {
  const opacity = useTransform(scrollY, [0, 28], [0, 1]);
  const paper = (percent: number) => `hsl(var(--background) / ${percent}%)`;

  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[calc(env(safe-area-inset-top)+60px)]">
      {BLURS.map(({ px, to }) => {
        const mask = `linear-gradient(to bottom, black ${to * 0.4}%, transparent ${to}%)`;
        const blur = `blur(${px}px)`;
        // faded one by one: an opacity on their parent would stop them seeing the list behind
        return (
          <motion.div
            key={px}
            className="absolute inset-0"
            style={{ opacity, backdropFilter: blur, WebkitBackdropFilter: blur, maskImage: mask, WebkitMaskImage: mask }}
          />
        );
      })}
      <motion.div
        className="absolute inset-0"
        style={{
          opacity,
          // solid where it meets the bar, so there is no seam
          background: `linear-gradient(to bottom, ${paper(100)} 0%, ${paper(82)} 25%, ${paper(45)} 55%, ${paper(0)} 100%)`,
        }}
      />
    </div>
  );
};

export default TopFade;
