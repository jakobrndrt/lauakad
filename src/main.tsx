import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "./App.tsx";
import LaunchSplash from "./components/LaunchSplash";
import { DuoDefs } from "./lib/icons";
// served from the app itself: no third-party request before the first paint
import "@fontsource-variable/unbounded/wght.css";
import "@fontsource-variable/plus-jakarta-sans/wght.css";
import "./index.css";
import { readSession } from "./lib/timerSession";
import { trackAppOpen } from "./lib/analytics";
import { initMonitoring } from "./lib/monitoring";

// iOS only shows :active press states once something listens for touches
document.addEventListener("touchstart", () => {}, { passive: true });

// opening the app starts from the results, wherever it was left, unless a game is being timed
const startAt = import.meta.env.BASE_URL + (readSession() ? "timer" : "");
if (window.location.pathname !== startAt) {
  window.history.replaceState(null, "", startAt);
}

// opens the app without a connection; only in the built site, where the file names are final
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch((error) => console.error("Service worker:", error));
  });
}

trackAppOpen();
initMonitoring();

createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <DuoDefs />
    <App />
    <LaunchSplash />
  </MotionConfig>,
);
