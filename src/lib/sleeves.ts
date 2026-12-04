/** Box colours: `paper` is the base tone, `ink` the text, `fill` the flowing gradient. */
export interface Sleeve {
  paper: string;
  ink: string;
  fill: string;
}

// Soft blobs of neighbouring hues over a pale base, like the player cards.
const sleeve = (paper: string, ink: string, [a, b, c]: string[]): Sleeve => ({
  paper,
  ink,
  fill: [
    `radial-gradient(ellipse 65% 130% at 90% 45%, ${a}b8 0%, transparent 70%)`,
    `radial-gradient(ellipse 75% 120% at 4% 95%, ${b}a6 0%, transparent 70%)`,
    `radial-gradient(ellipse 55% 100% at 60% 0%, ${c}8c 0%, transparent 68%)`,
    `radial-gradient(ellipse 45% 90% at 30% 55%, ${a}4d 0%, transparent 65%)`,
    paper,
  ].join(", "),
});

// Shared by the games stack, the picker and the sheets. Colours are 6-digit hex so alpha can be appended.
const SLEEVES: Sleeve[] = [
  sleeve("#ffe4da", "#6f2415", ["#ff8466", "#ffb04d", "#f56a9a"]), // coral
  sleeve("#dbf3ee", "#124a49", ["#4cc4b6", "#7ccdf2", "#78dc9c"]), // teal
  sleeve("#ffefc6", "#5f3d04", ["#ffc22e", "#ff9650", "#f0da48"]), // amber
  sleeve("#e1e8ff", "#1f3166", ["#7391ff", "#5fc4f5", "#b193ff"]), // blue
  sleeve("#f6eee0", "#4d3b24", ["#dfbc84", "#f0ac90", "#cfcd8c"]), // sand
  sleeve("#fce4f0", "#651f4a", ["#f27ab5", "#c287f0", "#ff9494"]), // plum
  sleeve("#e7f4d8", "#2b4a13", ["#92cc52", "#4fc486", "#e0d54c"]), // green
  sleeve("#ece6fd", "#382767", ["#a285f0", "#85a0ff", "#e691dd"]), // lilac
];

/** Header background: the box gradient, settling into the base tone so what follows joins without a seam. */
export const headerFill = ({ paper, fill }: Sleeve) =>
  `linear-gradient(to bottom, transparent 55%, ${paper} 100%), ${fill}`;

export const hashName = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * A game keeps its colour however the list is sorted. `games` is newest first, so
 * colours are counted from the oldest game and adding one leaves the others alone.
 */
export const getSleeve = (gameId: string, games: { id: string }[]) => {
  const index = games.findIndex((g) => g.id === gameId);
  return SLEEVES[(index < 0 ? 0 : games.length - 1 - index) % SLEEVES.length];
};

/** The colour the next game to be added will get. */
export const newSleeve = (games: unknown[]) => SLEEVES[games.length % SLEEVES.length];
