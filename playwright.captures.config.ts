import { defineConfig } from "@playwright/test";
import tests from "./playwright.config";

/**
 * Takes the pictures of the app for the landing page and the README: `npm run captures`.
 * Same app and same local Supabase as the tests, with people who do not exist (SPEC-landing §5).
 */
export default defineConfig({
  testDir: "./captures",
  testMatch: "*.capture.ts",
  fullyParallel: true,
  timeout: 240_000,
  reporter: "list",
  use: { baseURL: "http://localhost:3000" },
  webServer: tests.webServer,
});
