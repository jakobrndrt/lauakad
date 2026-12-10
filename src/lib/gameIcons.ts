// Our own 3D-rendered game pictures. Each folder in public/art holds 25 angles of one picture,
// from -36° to +36° in 3° steps; 12.webp is the front view used wherever the picture stands still.
const ART_SLUGS: Record<string, string> = {
  "7 Wonders": "7-wonders",
  "Azul": "azul",
  "Carcassone": "carcassonne",
  "Carcassonne": "carcassonne",
  "Catan": "catan",
  "Dos": "dos",
  "Game of Trains": "game-of-trains",
  "Metsas": "metsas",
  "Monopoly Deal": "monopoly-deal",
  "Pikoko": "pikoko",
  "Planet": "planet",
  "Rummy": "rummy",
  "Splendor": "splendor",
  "Stone Age": "stone-age",
  "Tiivulised": "tiivulised",
  "Uno": "uno",
};

export const ART_FRAMES = 25;
export const ART_STEP_DEG = 3;
export const ART_FRONT = (ART_FRAMES - 1) / 2;

export const artFrame = (slug: string, frame: number) =>
  `${import.meta.env.BASE_URL}art/${slug}/${String(frame).padStart(2, "0")}.webp`;

export const getArtSlug = (name?: string | null): string | undefined =>
  name ? ART_SLUGS[name] : undefined;

/** Front views of every picture we have. */
export const GAME_ICONS: Record<string, string> = Object.fromEntries(
  Object.entries(ART_SLUGS).map(([name, slug]) => [name, artFrame(slug, ART_FRONT)]),
);

/** Our own picture wins over a stored one; returns undefined if neither exists. */
export const getGameIcon = (
  name?: string | null,
  iconUrl?: string | null,
): string | undefined => {
  if (name && GAME_ICONS[name]) return GAME_ICONS[name];
  return iconUrl || undefined;
};
