import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Cover pictures live in Supabase Storage as covers/<game id>.jpg, never in the repo.
const BUCKET = "game-icons";

/** Public URLs of the cover pictures, by game id. */
export function useGameCovers() {
  const [covers, setCovers] = useState<Record<string, string>>({});

  useEffect(() => {
    supabase.storage
      .from(BUCKET)
      .list("covers", { limit: 1000 })
      .then(({ data }) => {
        const found: Record<string, string> = {};
        for (const f of data ?? []) {
          if (!f.name.endsWith(".jpg")) continue;
          const { publicUrl } = supabase.storage.from(BUCKET).getPublicUrl(`covers/${f.name}`).data;
          found[f.name.slice(0, -4)] = `${publicUrl}?v=${encodeURIComponent(f.updated_at ?? "")}`;
        }
        setCovers(found);
      });
  }, []);

  return covers;
}
