import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Served from https://<user>.github.io/lauakad/
export default defineConfig({
  base: "/lauakad/",
  server: { host: "::", port: 8080 },
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
