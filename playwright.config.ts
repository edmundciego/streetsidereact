import { defineConfig, devices } from "@playwright/test";

/**
 * Point the run at a deployed environment with
 *   PLAYWRIGHT_BASE_URL=https://6ammart-react.6amtech.com yarn test:e2e
 * When the base URL is local, Playwright boots the app and reuses an already-
 * running server if one is up. Set PLAYWRIGHT_PRODUCTION=1 after `next build`
 * to run the production server and enable production performance budgets.
 */
const productionMode = process.env.PLAYWRIGHT_PRODUCTION === "1";
const baseURL =
  process.env.PLAYWRIGHT_BASE_URL ||
  (productionMode ? "http://localhost:3001" : "http://localhost:3000");
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(baseURL);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: {
    timeout: 10_000,
    // Visual regression: tolerate sub-pixel noise, freeze animations.
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    },
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers:
    process.env.CI || process.env.PLAYWRIGHT_PERFORMANCE_BUDGETS === "1"
      ? 1
      : undefined,
  reporter: [
    [process.env.CI ? "github" : "list"],
    ["html", { open: "never" }],
  ],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // The app is locale/direction aware; pin these so runs are reproducible.
    locale: "en-US",
    timezoneId: "Asia/Dhaka",
    launchOptions: {
      args: ["--disable-cache"],
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
        : {}),
    },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
    // Run `npx playwright install firefox webkit` before enabling these.
    // { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    // { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: isLocal
    ? {
        command: productionMode ? "npm run start -- --port 3001" : "yarn dev",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      }
    : undefined,
});
