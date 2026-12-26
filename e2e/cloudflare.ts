import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

/*
 * Starts the app the way Cloudflare runs it: the Worker of worker.js in workerd, once
 * OpenNext has built it. For playwright.worker.config.ts.
 */

const { env } = process;
const settings = {
  SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_SECRET_KEY: env.SUPABASE_SECRET_KEY,
  VAPID_PUBLIC_KEY: env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: env.VAPID_PRIVATE_KEY,
  WORKERS_AI_URL: env.WORKERS_AI_URL,
  PUSH_TEST_ORIGIN: env.PUSH_TEST_ORIGIN,
};

// With a file of its own, Wrangler does not read .dev.vars: the real keys stay out of the tests. The
// ones here are of the local Supabase and of the services that pretend.
mkdirSync(".wrangler", { recursive: true });
writeFileSync(
  ".wrangler/tests.env",
  Object.entries(settings)
    .map(([name, value]) => `${name}="${value ?? ""}"\n`)
    .join(""),
);

const worker = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--port=3000",
    // Without the real AI, which needs somebody signed in to Cloudflare.
    "--local",
    "--env-file=.wrangler/tests.env",
    "--show-interactive-dev-session=false",
  ],
  { stdio: "inherit" },
);
worker.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => worker.kill());
