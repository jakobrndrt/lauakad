import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// The app is served from https://<user>.github.io/lauakad/app/ (the landing page lives at /lauakad/, see vite.landing.config.ts)
export default defineConfig({
  base: "/lauakad/app/",
  server: { host: "::", port: 8080 },
  plugins: [react()],
  build: {
    outDir: "dist/app",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // libraries change less often than the app, so a new release leaves them cached on the phone
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          supabase: ["@supabase/supabase-js"],
          motion: ["motion"],
        },
      },
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
