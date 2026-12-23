// Applies the new migrations to the database of development, and leaves written which one is the last.
// The deploy workflow reads it and refuses to publish an app that is ahead of its database.
// Needs the Supabase CLI and the GitHub CLI with their sessions open. Run it before merging.
import { execSync } from "node:child_process";
import { newestMigration } from "../src/lib/deploy/migrations.ts";
import { APPLIED_MIGRATION, DEV_PROJECT } from "../src/lib/deploy/settings.ts";

const run = (command: string) => execSync(command, { stdio: "inherit" });

run(`npx supabase db push --remote=${DEV_PROJECT} --yes`);
run(`gh variable set ${APPLIED_MIGRATION} --env dev --body ${newestMigration()}`);
