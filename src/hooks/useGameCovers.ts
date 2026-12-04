import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Cover pictures live in Supabase Storage as covers/<game id>.jpg, never in the repo.
const BUCKET = "game-icons";
const SIZE = 900;

const publicUrl = (file: string, version: string) =>
  `${supabase.storage.from(BUCKET).getPublicUrl(`covers/${file}`).data.publicUrl}?v=${encodeURIComponent(version)}`;

/** Centre-crops to a square and shrinks, so phone photos stay small. */
const toSquareJpeg = async (file: File): Promise<Blob> => {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(SIZE, side);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/jpeg", 0.88),
  );
};

export function useGameCovers() {
  const [covers, setCovers] = useState<Record<string, string>>({});

  useEffect(() => {
    supabase.storage
      .from(BUCKET)
      .list("covers", { limit: 1000 })
      .then(({ data }) => {
        const found: Record<string, string> = {};
        for (const f of data ?? []) {
          if (f.name.endsWith(".jpg")) found[f.name.slice(0, -4)] = publicUrl(f.name, f.updated_at ?? "");
        }
        setCovers(found);
      });
  }, []);

  const uploadCover = useCallback(async (gameId: string, file: File) => {
    const blob = await toSquareJpeg(file);
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(`covers/${gameId}.jpg`, blob, { upsert: true, contentType: "image/jpeg" });
    if (error) throw error;
    setCovers((prev) => ({ ...prev, [gameId]: publicUrl(`${gameId}.jpg`, String(Date.now())) }));
  }, []);

  return { covers, uploadCover };
}
