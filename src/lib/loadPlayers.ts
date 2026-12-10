import { supabase } from "@/integrations/supabase/client";
import { players } from "@/data/gamesData";
import { readCache, writeCache } from "@/lib/cache";

/** Fills the player list from the last visit; false if there is none. */
export function restorePlayers(): boolean {
  const names = readCache<string[]>("players");
  if (!names?.length) return false;
  players.splice(0, players.length, ...names);
  return true;
}

/** Loads the group's own players (not visitors). Returns how many there are; a new group has none yet. */
export async function loadPlayers(): Promise<number> {
  const { data, error } = await supabase.from("players").select("name").eq("is_guest", false).order("created_at");
  if (error) throw error;
  players.splice(0, players.length, ...(data ?? []).map((p) => p.name));
  writeCache("players", players);
  return players.length;
}
