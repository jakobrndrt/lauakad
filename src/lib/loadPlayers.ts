import { supabase } from "@/integrations/supabase/client";
import { players } from "@/data/gamesData";

export async function loadPlayers(): Promise<void> {
  const { data, error } = await supabase.from("players").select("name").order("created_at");
  if (error) throw error;
  if (!data?.length) throw new Error("No players found");
  players.splice(0, players.length, ...data.map((p) => p.name));
}
