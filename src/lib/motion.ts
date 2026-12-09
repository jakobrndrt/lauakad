/**
 * The motion system: one set of springs, easings, durations and press depths.
 * Rules: every motion explains something; springs stay interruptible; only transform and
 * opacity move; quiet by default, loud only for rewards (<= 900 ms); reduced motion is instant
 * (the app root wraps everything in <MotionConfig reducedMotion="user">).
 */
export const spring = {
  /** finger down: fast and firm */
  tap: { type: "spring", stiffness: 520, damping: 30 },
  /** finger up: a small overshoot */
  release: { type: "spring", stiffness: 300, damping: 16 },
  /** default for things that move or resize */
  soft: { type: "spring", stiffness: 320, damping: 24 },
  /** sheets and page slides */
  sheet: { type: "spring", stiffness: 380, damping: 34 },
  /** reordering, layout changes, lists */
  gentle: { type: "spring", stiffness: 220, damping: 22 },
  /** small pops: numbers, badges, selections */
  bouncy: { type: "spring", stiffness: 260, damping: 15 },
  /** rewards only: winners, crowns, landings */
  reward: { type: "spring", stiffness: 180, damping: 12 },
  /** the launch splash: light and playful, a long happy wobble */
  launch: { type: "spring", stiffness: 170, damping: 9 },
  /** the launch splash words, and the pieces flying home */
  launchSoft: { type: "spring", stiffness: 190, damping: 13 },
} as const;

export const ease = {
  out: [0.16, 1, 0.3, 1],
  in: [0.4, 0, 1, 1],
} as const;

/** seconds */
export const dur = { fade: 0.15, exit: 0.14, enter: 0.22, reward: 0.9 } as const;

/** scale while pressed; the same values live in index.css as .tap-nav / .tap-button / .tap-row */
export const press = { nav: 0.9, button: 0.96, row: 0.98 } as const;

/** seconds between items that enter one after another (at most 6 items) */
export const stagger = 0.04;
