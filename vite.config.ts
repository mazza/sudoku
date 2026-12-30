import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev serves `/`. A production build uses BASE_PATH, or `/sudoku/` when it is unset.
export default defineConfig(({ command }) => ({
  base: command === "build" ? process.env.BASE_PATH || "/sudoku/" : "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
}));
