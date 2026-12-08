import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "./App.tsx";
import { DuoDefs } from "./lib/icons";
import "./index.css";
import { readSession } from "./lib/timerSession";

// iOS only shows :active press states once something listens for touches
document.addEventListener("touchstart", () => {}, { passive: true });

// opening the app starts from the results, wherever it was left, unless a game is being timed
const startAt = import.meta.env.BASE_URL + (readSession() ? "timer" : "");
if (window.location.pathname !== startAt) {
  window.history.replaceState(null, "", startAt);
}

createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <DuoDefs />
    <App />
  </MotionConfig>,
);
