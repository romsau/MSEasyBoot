import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "visual",
  outputDir: "visual-results",
  snapshotPathTemplate: "visual/captures/{arg}{ext}",
  forbidOnly: true,
  fullyParallel: true,
  reporter: "list",
  use: {
    browserName: "webkit",
    baseURL: "http://localhost:1421",
    viewport: { width: 450, height: 680 },
  },
  webServer: [
    {
      command: "npm run dev -- --port 1421 --bypass-lock",
      url: "http://localhost:1421",
      reuseExistingServer: false,
    },
    {
      command: "npx vite build && npm run preview",
      url: "http://localhost:1422",
      reuseExistingServer: false,
    },
  ],
});
