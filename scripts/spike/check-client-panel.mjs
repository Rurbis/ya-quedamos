// Spike only: opens /spike/panel-client in headless Chromium as the load-test user and
// checks that the browser rendered the 100 rows it read from Supabase.
//
// Usage: node --env-file=.env.spike.local scripts/spike/check-client-panel.mjs <baseUrl>

import { chromium } from "@playwright/test";

const baseUrl = process.argv[2];
const { SPIKE_EMAIL: email, SPIKE_PASSWORD: password } = process.env;
if (!baseUrl || !email || !password) {
  console.error("usage: node --env-file=.env.spike.local check-client-panel.mjs <baseUrl>");
  process.exit(1);
}

const browser = await chromium.launch();
try {
  const context = await browser.newContext({ baseURL: baseUrl });
  const login = await context.request.post("/spike/login", { data: { email, password } });
  if (login.status() !== 204) throw new Error(`login failed with HTTP ${login.status()}`);

  const page = await context.newPage();
  await page.goto("/spike/panel-client");
  await page.locator('[data-spike="panel-client-ready"]').waitFor({ timeout: 15_000 });
  const rows = await page.locator("[data-spike-row]").count();
  console.log(JSON.stringify({ rendered: true, rows }));
  if (rows !== 100) process.exit(1);
} finally {
  await browser.close();
}
