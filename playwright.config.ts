import { defineConfig, devices } from "@playwright/test";

// E2E smoke tests (CLAUDE.md "Testing"). Requires `pnpm dev` + a Convex dev deployment.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  // One local retry: this dev machine has ~1 s round trips to Convex Cloud, so auth steps occasionally stall.
  retries: process.env.CI ? 2 : 1,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 780 } } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : { command: "pnpm dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
