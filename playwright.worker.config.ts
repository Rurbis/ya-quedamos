import { defineConfig, devices } from "@playwright/test";
import tests from "./playwright.config";

/**
 * The routes with secret keys and the headers, in the runtime of Cloudflare instead of Node:
 * `npm run test:worker`. There the Worker answers those routes before Next.js (worker.js).
 */
const [ai, push, app] = tests.webServer as Extract<typeof tests.webServer, readonly unknown[]>;
if (!ai || !push || !app) throw new Error("playwright.config.ts has to start three servers");

export default defineConfig({
  ...tests,
  testMatch: [
    "worker.check.ts",
    "errors.spec.ts",
    "journey.spec.ts",
    "receipts.spec.ts",
    "notifications.spec.ts",
    "security.spec.ts",
  ],
  projects: [{ name: "worker", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    ai,
    push,
    {
      ...app,
      // populateCache leaves the pages where the Worker looks for them, as publishing does. Without them
      // Next.js would write each one again, and without its list of scripts (ADR-0004).
      command:
        "npx opennextjs-cloudflare build && npx opennextjs-cloudflare populateCache local --config wrangler.cache.jsonc && node e2e/cloudflare.ts",
      timeout: 300_000,
    },
  ],
});
