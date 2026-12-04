import carcassonneIcon from "@/assets/game-icons/carcassonne.png";
import catanIcon from "@/assets/game-icons/catan.png";
import wondersIcon from "@/assets/game-icons/7wonders.png";
import monopolyDealIcon from "@/assets/game-icons/monopoly-deal.png";
import splendorIcon from "@/assets/game-icons/splendor.png";
import pikokoIcon from "@/assets/game-icons/pikoko.png";
import stoneAgeIcon from "@/assets/game-icons/stone-age.png";
import gameOfTrainsIcon from "@/assets/game-icons/game-of-trains.png";
import tiivulisedIcon from "@/assets/game-icons/tiivulised.png";
import dosIcon from "@/assets/game-icons/dos.png";
import rummyIcon from "@/assets/game-icons/rummy.png";
import unoIcon from "@/assets/game-icons/uno.png";
import azulIcon from "@/assets/game-icons/azul.png";

// Hand-curated icons that take precedence over AI-generated ones.
export const GAME_ICONS: Record<string, string> = {
  "Carcassone": carcassonneIcon,
  "Catan": catanIcon,
  "7 Wonders": wondersIcon,
  "Monopoly Deal": monopolyDealIcon,
  "Splendor": splendorIcon,
  "Pikoko": pikokoIcon,
  "Stone Age": stoneAgeIcon,
  "Game of Trains": gameOfTrainsIcon,
  "Tiivulised": tiivulisedIcon,
  "Dos": dosIcon,
  "Rummy": rummyIcon,
  "Uno": unoIcon,
  "Azul": azulIcon,
};

/**
 * Resolve the best icon URL for a given game. Hand-curated icons win over
 * AI-generated ones; returns undefined if neither exists.
 */
export const getGameIcon = (
  name?: string | null,
  iconUrl?: string | null,
): string | undefined => {
  if (name && GAME_ICONS[name]) return GAME_ICONS[name];
  return iconUrl || undefined;
};
