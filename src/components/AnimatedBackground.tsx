import { GrainGradient } from "@paper-design/shaders-react";

/**
 * Subtle animated pastel grain gradient used as the global app background.
 * Sits fixed behind everything (z-[-1]) so all rounded card areas reveal it.
 */
const AnimatedBackground = () => {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none"
    >
      <GrainGradient
        style={{ width: "100%", height: "100%" }}
        colorBack="hsl(40, 70%, 96%)"
        colors={[
          "hsl(20, 100%, 84%)",  // pastel coral-orange
          "hsl(48, 100%, 86%)",  // bright pastel yellow
          "hsl(8, 95%, 86%)",    // soft pastel red-pink
          "hsl(38, 90%, 90%)",   // light beige
        ]}
        softness={0.55}
        intensity={0.95}
        noise={0.35}
        shape="wave"
        speed={1.6}
      />
    </div>
  );
};

export default AnimatedBackground;
