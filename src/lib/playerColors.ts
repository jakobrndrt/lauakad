import type React from "react";
import { players, getPlayerSlot } from "@/data/gamesData";

export type ColorKey = "red" | "pink" | "blue" | "yellow" | "green" | "brown" | "purple";

export interface ColorPreset {
  main: string;       // HSL values e.g. "0 70% 45%"
  bg: string;
  border: string;
  accents: string[];   // HSL values for gradient accents
  confetti: string[];  // Hex colors for confetti
}

export const COLOR_PRESETS: Record<ColorKey, ColorPreset> = {
  red: {
    main: "0 70% 45%",
    bg: "0 100% 97%",
    border: "0 100% 94%",
    accents: ["340 75% 50%", "30 90% 58%", "10 80% 55%", "355 65% 48%", "20 85% 60%"],
    confetti: ["#b91c1c", "#dc2626", "#ef4444"],
  },
  pink: {
    main: "344 95% 77%",
    bg: "344 100% 97%",
    border: "344 100% 94%",
    accents: ["280 60% 65%", "20 80% 72%", "335 80% 65%", "300 55% 70%", "350 90% 75%"],
    confetti: ["#ec4899", "#f472b6", "#f9a8d4"],
  },
  blue: {
    main: "214 85% 45%",
    bg: "214 100% 97%",
    border: "214 100% 94%",
    accents: ["250 60% 52%", "175 70% 40%", "195 80% 48%", "220 75% 45%", "240 50% 55%"],
    confetti: ["#2563eb", "#3b82f6", "#60a5fa"],
  },
  yellow: {
    main: "45 85% 45%",
    bg: "45 100% 96%",
    border: "45 100% 93%",
    accents: ["15 75% 48%", "85 55% 42%", "42 90% 45%", "30 85% 52%", "55 70% 48%"],
    confetti: ["#ca8a04", "#eab308", "#facc15"],
  },
  green: {
    main: "145 60% 40%",
    bg: "145 80% 96%",
    border: "145 80% 93%",
    accents: ["170 55% 38%", "120 50% 45%", "155 65% 42%", "135 70% 35%", "100 45% 48%"],
    confetti: ["#15803d", "#22c55e", "#4ade80"],
  },
  brown: {
    main: "28 60% 38%",
    bg: "28 80% 96%",
    border: "28 80% 93%",
    accents: ["15 55% 42%", "38 65% 45%", "22 70% 35%", "10 50% 48%", "42 55% 40%"],
    confetti: ["#92400e", "#b45309", "#d97706"],
  },
  purple: {
    main: "270 60% 50%",
    bg: "270 100% 97%",
    border: "270 100% 94%",
    accents: ["250 55% 55%", "290 65% 52%", "280 70% 48%", "260 50% 60%", "300 60% 55%"],
    confetti: ["#7c3aed", "#8b5cf6", "#a78bfa"],
  },
};

export const ALL_COLOR_KEYS: ColorKey[] = ["red", "pink", "blue", "yellow", "green", "brown", "purple"];

// --- CSS Variable injection ---
// Per-slot CSS vars (--p-1-main, --p-1-bg, --p-1-border).
const DEFAULT_SLOT_COLORS: ColorKey[] = ["blue", "pink", "yellow", "red"];

let _playerColorMap: Record<string, ColorKey> = {};

export function setGlobalPlayerColorMap(map: Record<string, ColorKey>) {
  _playerColorMap = { ...map };
  const root = document.documentElement;
  players.forEach((name, i) => {
    const preset = COLOR_PRESETS[map[name.toLowerCase()] || DEFAULT_SLOT_COLORS[i] || "blue"];
    root.style.setProperty(`--p-${i + 1}-main`, preset.main);
    root.style.setProperty(`--p-${i + 1}-bg`, preset.bg);
    root.style.setProperty(`--p-${i + 1}-border`, preset.border);
  });
}

function resolveColorKey(playerName: string): ColorKey {
  return _playerColorMap[playerName.toLowerCase()] || "blue";
}

function getPreset(playerName: string): ColorPreset {
  return COLOR_PRESETS[resolveColorKey(playerName)];
}

// --- Class-based API ---

// Written out in full so Tailwind can find every class.
const SLOT_CLASSES = {
  text: [
    "text-foreground",
    "text-[hsl(var(--p-1-main))]",
    "text-[hsl(var(--p-2-main))]",
    "text-[hsl(var(--p-3-main))]",
    "text-[hsl(var(--p-4-main))]",
  ],
  bg: [
    "bg-secondary/30",
    "bg-[hsl(var(--p-1-bg))]",
    "bg-[hsl(var(--p-2-bg))]",
    "bg-[hsl(var(--p-3-bg))]",
    "bg-[hsl(var(--p-4-bg))]",
  ],
  border: [
    "border-border",
    "border-[hsl(var(--p-1-border))]",
    "border-[hsl(var(--p-2-border))]",
    "border-[hsl(var(--p-3-border))]",
    "border-[hsl(var(--p-4-border))]",
  ],
  rank: [
    "text-muted-foreground border-muted-foreground",
    "text-[hsl(var(--p-1-border))] border-[hsl(var(--p-1-border))]",
    "text-[hsl(var(--p-2-border))] border-[hsl(var(--p-2-border))]",
    "text-[hsl(var(--p-3-border))] border-[hsl(var(--p-3-border))]",
    "text-[hsl(var(--p-4-border))] border-[hsl(var(--p-4-border))]",
  ],
  pill: [
    "bg-secondary/30 border-border text-muted-foreground",
    "bg-[hsl(var(--p-1-bg))] border-[hsl(var(--p-1-border))] text-[hsl(var(--p-1-main))]",
    "bg-[hsl(var(--p-2-bg))] border-[hsl(var(--p-2-border))] text-[hsl(var(--p-2-main))]",
    "bg-[hsl(var(--p-3-bg))] border-[hsl(var(--p-3-border))] text-[hsl(var(--p-3-main))]",
    "bg-[hsl(var(--p-4-bg))] border-[hsl(var(--p-4-border))] text-[hsl(var(--p-4-main))]",
  ],
  shadow: [
    "shadow-[inset_-30px_-30px_40px_-10px_hsl(var(--secondary)),inset_30px_30px_40px_-10px_hsl(var(--secondary))]",
    "shadow-[inset_-30px_-30px_40px_-10px_hsl(var(--p-1-bg)),inset_30px_30px_40px_-10px_hsl(var(--p-1-bg))]",
    "shadow-[inset_-30px_-30px_40px_-10px_hsl(var(--p-2-bg)),inset_30px_30px_40px_-10px_hsl(var(--p-2-bg))]",
    "shadow-[inset_-30px_-30px_40px_-10px_hsl(var(--p-3-bg)),inset_30px_30px_40px_-10px_hsl(var(--p-3-bg))]",
    "shadow-[inset_-30px_-30px_40px_-10px_hsl(var(--p-4-bg)),inset_30px_30px_40px_-10px_hsl(var(--p-4-bg))]",
  ],
} as const;

const slotClass = (kind: keyof typeof SLOT_CLASSES, name: string) =>
  SLOT_CLASSES[kind][getPlayerSlot(name)] ?? SLOT_CLASSES[kind][0];

export const getPlayerColorClass = (playerName: string) => slotClass("text", playerName);
export const getPlayerTextColor = (playerName: string) => slotClass("text", playerName);
export const getPlayerBgColor = (playerName: string) => slotClass("bg", playerName);
export const getPlayerBorderColor = (playerName: string) => slotClass("border", playerName);
export const getRankBadgeClass = (playerName: string) => slotClass("rank", playerName);
export const getSujefaPillClass = (playerName: string) => slotClass("pill", playerName);
export const getPlayerShadowClass = (playerName: string) => slotClass("shadow", playerName);

// --- Style-based API (for gradients and glow — these use inline styles, no Tailwind needed) ---

export const getPlayerGradientStyle = (playerName: string): React.CSSProperties => {
  const preset = getPreset(playerName);
  const [a0, a1, a2, a3, a4] = preset.accents;

  const gradient = `
    radial-gradient(ellipse 90% 110% at 85% 50%, hsl(${preset.main} / 0.35) 0%, transparent 70%),
    radial-gradient(ellipse 100% 80% at 5% 90%, hsl(${a0} / 0.25) 0%, transparent 70%),
    radial-gradient(ellipse 85% 90% at 90% 10%, hsl(${a1} / 0.22) 0%, transparent 65%),
    radial-gradient(ellipse 70% 80% at 75% 60%, hsl(${a2} / 0.15) 0%, transparent 65%),
    radial-gradient(ellipse 90% 60% at 35% 15%, hsl(${a3} / 0.12) 0%, transparent 70%),
    radial-gradient(ellipse 60% 70% at 55% 75%, hsl(${a4} / 0.1) 0%, transparent 60%),
    hsl(${preset.bg})`;

  return { background: gradient };
};

export const getPlayerEdgeGradientStyle = (playerName: string): React.CSSProperties => {
  const preset = getPreset(playerName);
  return {
    background: `
      linear-gradient(to right, hsl(${preset.main} / 0.12) 0%, hsl(${preset.main} / 0.04) 30%, transparent 60%),
      hsl(var(--card))
    `.trim(),
  };
};

export const getPlayerScoreGlowStyle = (playerName: string): React.CSSProperties => {
  const preset = getPreset(playerName);
  return {
    textShadow: `0 4px 24px hsl(${preset.main} / 0.35), 0 1px 4px hsl(${preset.main} / 0.2)`,
    WebkitTextStroke: `1px hsl(${preset.main} / 0.15)`,
  };
};

export const getPlayerConfettiColors = (playerName: string): string[] => {
  const preset = getPreset(playerName);
  return preset.confetti;
};

export const getPlayerShadowStyle = (playerName: string): React.CSSProperties => {
  const preset = getPreset(playerName);
  return {
    boxShadow: `inset -30px -30px 40px -10px hsl(${preset.bg}), inset 30px 30px 40px -10px hsl(${preset.bg})`,
  };
};

// Color picker helpers
export const getColorSwatchStyle = (colorKey: ColorKey): React.CSSProperties => {
  const preset = COLOR_PRESETS[colorKey];
  return {
    backgroundColor: `hsl(${preset.main})`,
  };
};

export const getColorLabel = (colorKey: ColorKey): string => {
  const labels: Record<ColorKey, string> = {
    red: "Punane",
    pink: "Roosa",
    blue: "Sinine",
    yellow: "Kollane",
    green: "Roheline",
    brown: "Pruun",
    purple: "Lilla",
  };
  return labels[colorKey];
};


/** A strong, saturated backdrop in the player's colour, for full-screen moments. */
export const getPlayerVividStyle = (playerName: string): React.CSSProperties => {
  const preset = getPreset(playerName);
  const [a0, a1, a2] = preset.accents;
  return {
    background: `
      radial-gradient(ellipse 80% 60% at 15% 10%, hsl(${a1} / 0.85) 0%, transparent 70%),
      radial-gradient(ellipse 90% 70% at 90% 95%, hsl(${a0} / 0.9) 0%, transparent 70%),
      radial-gradient(ellipse 70% 60% at 80% 30%, hsl(${a2} / 0.6) 0%, transparent 70%),
      hsl(${preset.main})`,
  };
};

/** Light colours (pink) need dark writing on top, the rest takes white. */
export const isLightPlayerColor = (playerName: string): boolean =>
  parseFloat(getPreset(playerName).main.split(" ")[2]) >= 60;

/** The player's colour itself, e.g. for bars. */
export const getPlayerMainColor = (playerName: string): string => `hsl(${getPreset(playerName).main})`;
