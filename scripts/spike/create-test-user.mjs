// Spike only (SPEC-foundation §5): creates the load-test user in ya-quedamos-dev with a
// random password and saves both to .env.spike.local (git-ignored). Nothing is printed.
// Requires email confirmation to be off in that project (spec: dev project only).
//
// Usage: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY for the remote
// project in the shell (they are public values), then run
//   node scripts/spike/create-test-user.mjs

import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const OUTPUT = ".env.spike.local";
if (existsSync(OUTPUT)) {
  console.log(`${OUTPUT} already exists; nothing to do.`);
  process.exit(0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key?.startsWith("sb_publishable_")) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY first.");
  process.exit(1);
}

const email = "spike-loadtest@example.com";
const password = randomBytes(24).toString("base64url");
const supabase = createClient(url, key, { auth: { persistSession: false } });

const { data, error } = await supabase.auth.signUp({ email, password });
if (error) {
  console.error(`sign-up failed: ${error.message}`);
  process.exit(1);
}
if (!data.session) {
  console.error("sign-up returned no session: email confirmation is still on in this project.");
  process.exit(1);
}

writeFileSync(
  OUTPUT,
  `# Spike load-test user in ya-quedamos-dev (fake account). Never commit.\nSPIKE_EMAIL=${email}\nSPIKE_PASSWORD=${password}\n`,
);
console.log(`Test user created; credentials saved to ${OUTPUT}.`);
