import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Served from https://<user>.github.io/lauakad/
export default defineConfig({
  base: "/lauakad/",
  server: { host: "::", port: 8080 },
  plugins: [react()],
  build: {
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
