import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              id.includes("react-router") ||
              id.includes("react-dom") ||
              id.includes("/react/")
            ) {
              return "react-vendor";
            }
            if (id.includes("axios")) {
              return "http-vendor";
            }
            if (id.includes("lucide-react") || id.includes("react-hot-toast")) {
              return "ui-vendor";
            }
          }
          return undefined;
        },
      },
    },
  },
});
