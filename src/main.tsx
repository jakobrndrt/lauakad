import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// iOS only shows :active press states once something listens for touches
document.addEventListener("touchstart", () => {}, { passive: true });

createRoot(document.getElementById("root")!).render(<App />);
