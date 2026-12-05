import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// iOS only shows :active press states once something listens for touches
document.addEventListener("touchstart", () => {}, { passive: true });

// opening the app always starts from the results, wherever it was left
if (window.location.pathname !== import.meta.env.BASE_URL) {
  window.history.replaceState(null, "", import.meta.env.BASE_URL);
}

createRoot(document.getElementById("root")!).render(<App />);
