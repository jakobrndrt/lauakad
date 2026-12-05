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

export async function loadPlayers(): Promise<void> {
  const { data, error } = await supabase.from("players").select("name").order("created_at");
  if (error) throw error;
  if (!data?.length) throw new Error("No players found");
  players.splice(0, players.length, ...data.map((p) => p.name));
  writeCache("players", players);
}
