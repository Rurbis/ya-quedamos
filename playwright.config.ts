import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// The tests create accounts in the same Supabase as the app they open (e2e/accounts.ts).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PORT = 3000;
/** Where e2e/fake-gemini.ts waits: the tests never reach the real one. */
const GEMINI_URL = "http://127.0.0.1:3901";
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    // Safari's engine: every browser on an iPhone uses it.
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
  webServer: [
    { command: "node e2e/fake-gemini.ts", url: GEMINI_URL, reuseExistingServer: !isCI },
    {
      // In CI the build already ran in an earlier step; locally build first so tests hit production output.
      command: isCI ? "npm run start" : "npm run build && npm run start",
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: { GEMINI_API_KEY: "only-for-tests", GEMINI_API_URL: GEMINI_URL },
    },
  ],
});
