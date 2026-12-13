import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Listen on every interface so phones, tablets and other laptops on the
  // same Wi-Fi can open the dev server through the host machine's LAN IP.
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
  build: {
    target: "esnext",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("react-router")) return "vendor-router";
          if (id.includes("react-dom") || id.includes("/react/")) return "vendor-react";
          if (id.includes("chart.js") || id.includes("react-chartjs-2")) return "vendor-charts";
          if (id.includes("stripe")) return "vendor-payments";
          if (id.includes("leaflet")) return "vendor-maps";
          if (id.includes("socket.io")) return "vendor-realtime";
          return "vendor";
        },
      },
    },
  },
});
