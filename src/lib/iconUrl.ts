import { supabase } from "@/integrations/supabase/client";

/** games.icon_url holds a file name in the game-icons bucket (or a full URL). */
export const resolveIconUrl = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  if (value.startsWith("http")) return value;
  return supabase.storage.from("game-icons").getPublicUrl(value).data.publicUrl;
};
