import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { FAKE_PUSH, testVapidKeys } from "./e2e/push";

// The tests create accounts in the same Supabase as the app they open (e2e/accounts.ts).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PORT = 3000;
/** Where e2e/fake-ai.ts waits: the tests never reach the real one. */
const AI_URL = "http://127.0.0.1:3901";
const isCI = Boolean(process.env.CI);
/** The tests that change what every other test shares (SPEC-platform-admin §8). */
const SHARED_SWITCH = /platform-controls\.spec\.ts/;

// The app is built and started with test keys for push, and sends only to e2e/fake-push.ts.
const vapid = testVapidKeys();
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = vapid.publicKey;
process.env.VAPID_PRIVATE_KEY = vapid.privateKey;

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
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: SHARED_SWITCH },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: SHARED_SWITCH },
    // Safari's engine: every browser on an iPhone uses it.
    { name: "iphone", use: { ...devices["iPhone 15"] }, testIgnore: SHARED_SWITCH },
    // Turning off the reading of tickets stops it for every test: these wait for all the others.
    // Alone: `npx playwright test --project platform --no-deps`.
    {
      name: "platform",
      use: { ...devices["Desktop Chrome"] },
      testMatch: SHARED_SWITCH,
      dependencies: ["desktop", "mobile", "iphone"],
    },
  ],
  webServer: [
    { command: "node e2e/fake-ai.ts", url: AI_URL, reuseExistingServer: !isCI },
    { command: "node e2e/fake-push.ts", url: FAKE_PUSH, reuseExistingServer: !isCI },
    {
      // In CI the build already ran in an earlier step; locally build first so tests hit production output.
      command: isCI ? "npm run start" : "npm run build && npm run start",
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: {
        WORKERS_AI_URL: AI_URL,
        // Not the one that .env.local may ask for.
        RECEIPT_MODEL: "",
        PUSH_TEST_ORIGIN: FAKE_PUSH,
      },
    },
  ],
});
