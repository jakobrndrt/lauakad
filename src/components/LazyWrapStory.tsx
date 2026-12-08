import { Suspense, type ComponentProps } from "react";
import { WrapStory } from "@/lib/lazyLoad";

/** Same as WrapStory, but fetched on demand. Keep it a direct child of AnimatePresence for the exit. */
const LazyWrapStory = (props: ComponentProps<typeof WrapStory>) => (
  <Suspense fallback={null}>
    <WrapStory {...props} />
  </Suspense>
);

export default LazyWrapStory;
