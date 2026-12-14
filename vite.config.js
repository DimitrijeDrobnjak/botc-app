import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  // host: true -> app je dostupan i sa telefona u istoj Wi-Fi mreži
  server: { host: true },
  // unapred pripremi pakete za import skripti, da Vite ne osvežava stranicu usred importa
  optimizeDeps: {
    include: ["tesseract.js", "pdfjs-dist"],
  },
  preview: { host: true },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "apple-touch-icon.png"],
      workbox: {
        // pozadine su ~2.5 MB, podrazumevani limit je 2 MB
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,png,jpg,jpeg,webp,svg,ttf}"],
      },
      manifest: {
        name: "BotC Grimoire",
        short_name: "Grimoire",
        description: "Storyteller's grimoire for Blood on the Clocktower",
        display: "fullscreen",
        display_override: ["fullscreen", "standalone"],
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        background_color: "#0b0810",
        theme_color: "#0b0810",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
});
