import { defineConfig } from "vite";
import path from "path";

// The landing page at https://www.lauakad.ee/: plain HTML, CSS and JS, no React, so it opens fast on any phone.
// It builds into the same dist folder as the app (which goes to dist/app) and reuses the app's pictures from there.
export default defineConfig({
  root: path.resolve(__dirname, "landing"),
  base: "/",
  publicDir: path.resolve(__dirname, "landing/public"),
  server: { host: "::", port: 8081 },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: false,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, "landing/index.html"),
        catan: path.resolve(__dirname, "landing/catan-punktid/index.html"),
        tulemused: path.resolve(__dirname, "landing/lauamangude-tulemused/index.html"),
        azul_punktid: path.resolve(__dirname, "landing/azul-punktid/index.html"),
        splendor_punktid: path.resolve(__dirname, "landing/splendor-punktid/index.html"),
        uno_punktid: path.resolve(__dirname, "landing/uno-punktid/index.html"),
        lauamangud_neljale: path.resolve(__dirname, "landing/lauamangud-neljale/index.html"),
      },
    },
  },
});
