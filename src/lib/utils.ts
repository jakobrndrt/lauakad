import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// our type scale (tailwind.config.ts) are font sizes; without this they were taken for colours,
// and a size class such as `text-body` silently removed the text colour next to it
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["title-xl", "title", "heading", "body", "body-sm", "caption"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
