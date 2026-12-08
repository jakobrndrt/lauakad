import { lazy, Suspense, useEffect, useState } from "react";
import { whenIdle } from "@/lib/lazyLoad";

// the moving gradient (and its shader code) arrives after the first paint
const Shader = lazy(() => import("@/components/AnimatedBackground"));

// the same colours, standing still, so nothing jumps when the shader takes over
const still =
  "radial-gradient(70% 55% at 15% 12%, hsl(20, 100%, 84%), transparent 70%), radial-gradient(70% 55% at 90% 35%, hsl(48, 100%, 86%), transparent 70%), radial-gradient(80% 60% at 20% 95%, hsl(8, 95%, 86%), transparent 70%), hsl(40, 70%, 96%)";

/** Page background: shows at once as a still gradient, then starts moving once the phone is idle. */
const LazyBackground = ({ scene, calm }: { scene?: string; calm?: boolean }) => {
  const [ready, setReady] = useState(false);
  useEffect(() => whenIdle(() => setReady(true)), []);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10" style={{ background: still }}>
        {calm && <div className="absolute inset-0 bg-background/70" />}
      </div>
      {ready && (
        <Suspense fallback={null}>
          <Shader scene={scene} calm={calm} />
        </Suspense>
      )}
    </>
  );
};

export default LazyBackground;
