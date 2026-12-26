import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tauri from "./src-tauri/tauri.conf.json" with { type: "json" };

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  build: { target: ["safari16.4", "chrome111"] },
  server: {
    port: 1420,
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  preview: {
    port: 1422,
    strictPort: true,
    headers: { "Content-Security-Policy": tauri.app.security.csp },
  },
});
