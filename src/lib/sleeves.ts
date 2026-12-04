// Box colours shared by the game picker and the games stack: [background, ink].
const SLEEVES: [string, string][] = [
  ["#c8553d", "#fff4e6"], ["#2f6f73", "#eaf7f4"], ["#e3a63b", "#33210a"], ["#3d4f8f", "#eef0ff"],
  ["#efe3cc", "#3a2c1a"], ["#7b3f61", "#ffeef6"], ["#5b7f3b", "#f3fbe9"], ["#222222", "#f3d9a4"],
];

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
