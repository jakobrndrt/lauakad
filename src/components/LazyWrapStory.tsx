import { Suspense, type ComponentProps } from "react";
import { lazyWithPreload } from "@/lib/lazyLoad";

// the story and its picture saver (html-to-image) load only when a story is opened, or when the phone is idle
const WrapStory = lazyWithPreload(() => import("@/components/WrapStory"));

export const preloadWrapStory = WrapStory.preload;

/** Same as WrapStory, but fetched on demand. Keep it a direct child of AnimatePresence for the exit. */
const LazyWrapStory = (props: ComponentProps<typeof WrapStory>) => (
  <Suspense fallback={null}>
    <WrapStory {...props} />
  </Suspense>
);

export default LazyWrapStory;
