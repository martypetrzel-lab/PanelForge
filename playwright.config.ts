import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "layout.spec.ts",
  fullyParallel: false,
  retries: 1,
  workers: 1,
  reporter: "line",
  outputDir: "test-results/playwright",
  use: {
    baseURL: "http://localhost:3000",
    browserName: "chromium",
    colorScheme: "dark",
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
