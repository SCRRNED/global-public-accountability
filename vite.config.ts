import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "node:url";

// Fully static, backend-free build. Output can be hosted on any free static host
// (GitHub Pages, Netlify, Cloudflare Pages, Vercel, etc.) with zero server cost.
export default defineConfig({
  base: "./", // relative base so it works under any sub-path / static host
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icons/icon-192.png", "icons/icon-512.png", "favicon.svg"],
      manifest: {
        name: "Küresel Kamu Hesap Verebilirliği",
        short_name: "GPA",
        description:
          "Kamu harcamaları, siyasi kararlar ve hesap verebilirlik için açık, ücretsiz araştırma platformu.",
        theme_color: "#0b1020",
        background_color: "#0b1020",
        display: "standalone",
        orientation: "portrait",
        start_url: "./",
        scope: "./",
        lang: "tr",
        categories: ["education", "news", "productivity", "reference"],
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      // `mode: "development"` keeps the generated service worker unminified.
      // The minifier crashes on low-memory Android/Termux builds; the SW is a
      // few KB, so shipping it unminified is harmless.
      workbox: {
        mode: "development",
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,json}"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
      },
      devOptions: {
        enabled: false,
      },
    } as never),
  ],
  build: {
    target: "es2019",
    chunkSizeWarningLimit: 1200,
  },
  // Accept the Arena live-preview host (and any host) in dev/preview.
  server: { host: true, allowedHosts: true as never },
  preview: { host: true, allowedHosts: true as never },
});
