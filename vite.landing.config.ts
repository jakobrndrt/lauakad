import { defineConfig } from "vite";
import path from "path";

// The landing page at https://<user>.github.io/lauakad/: plain HTML, CSS and JS, no React, so it opens fast on any phone.
// It builds into the same dist folder as the app (which goes to dist/app) and reuses the app's pictures from there.
export default defineConfig({
  root: path.resolve(__dirname, "landing"),
  base: "/lauakad/",
  envDir: __dirname, // the same .env as the app
  publicDir: path.resolve(__dirname, "landing/public"),
  server: { host: "::", port: 8081 },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: false,
  },
});
