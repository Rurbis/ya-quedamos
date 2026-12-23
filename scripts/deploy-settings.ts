// The first step of .github/workflows/deploy.yml: stops the job if something is missing, and leaves
// the settings ready for the steps that follow. It never prints a value.
import { appendFileSync } from "node:fs";
import { newestMigration } from "../src/lib/deploy/migrations.ts";
import { readSettings } from "../src/lib/deploy/settings.ts";

const { TARGET, VARIABLES, HAS_DATABASE_TOKEN, GITHUB_ENV, GITHUB_OUTPUT } = process.env;
if (TARGET !== "dev" && TARGET !== "production") throw new Error(`unknown target: ${TARGET}`);

const { values, project, problems, warnings } = readSettings(
  TARGET,
  JSON.parse(VARIABLES ?? "{}") as Record<string, string>,
  { hasDatabaseToken: HAS_DATABASE_TOKEN === "true", newestMigration: newestMigration() },
);
for (const warning of warnings) console.log(`::warning::${warning}`);
for (const problem of problems) console.log(`::error::${problem}`);
if (problems.length > 0) process.exit(1);

const lines = Object.entries({ ...values, SUPABASE_PROJECT: project })
  .filter(([, value]) => value !== "")
  .map(([name, value]) => `${name}=${value}\n`);
if (GITHUB_ENV) appendFileSync(GITHUB_ENV, lines.join(""));
if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `site=${values.SITE_URL}\n`);
console.log(`${TARGET}: everything in place to publish ${values.SITE_URL}`);
