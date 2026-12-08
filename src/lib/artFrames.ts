import { ART_FRAMES, artFrame } from "@/lib/gameIcons";

/**
 * A game picture's angles, decoded once into bitmaps, so showing one is a plain draw:
 * no image file is swapped or decoded while the sheet is moving.
 */
const cache = new Map<string, Promise<ImageBitmap[]>>();

const load = async (slug: string) =>
  Promise.all(
    Array.from({ length: ART_FRAMES }, async (_, i) => {
      const image = new Image();
      image.src = artFrame(slug, i);
      await image.decode();
      return createImageBitmap(image);
    }),
  );

/** Starts decoding ahead of time, e.g. when a box is first touched. Safe to call again. */
export const prepareArt = (slug: string) => {
  let frames = cache.get(slug);
  if (!frames) {
    frames = load(slug);
    // a failed load is tried again next time
    frames.catch(() => cache.delete(slug));
    cache.set(slug, frames);
  }
  return frames;
};
