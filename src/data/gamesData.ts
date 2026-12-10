export interface Player {
  name: string;
  scores: number[];
  total: number;
  scoreDates?: string[];
  originalRoundIndices?: number[];
}

export interface Game {
  id: string;
  name: string;
  players: Player[];
  duration?: string;
  countedInTotal: boolean;
  isSmallGame?: boolean;
  iconUrl?: string;
  /** visitors by the number of the round they played in */
  guestRounds?: Record<number, string[]>;
}

/**
 * Player names are loaded from the database after login (see loadPlayers).
 * The array is filled in place, ordered by when each player was created;
 * that order also decides each player's colour slot (1-4).
 */
export const players: string[] = [];

export const getPlayerSlot = (name: string): number =>
  players.findIndex((p) => p.toLowerCase() === name.toLowerCase()) + 1;
