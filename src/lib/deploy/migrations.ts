import { readdirSync } from "node:fs";

/** The version of the last migration of this repository: the digits that its file starts with. */
export function newestMigration(folder = "supabase/migrations"): string {
  const versions = readdirSync(folder).flatMap(
    (file) => /^(\d{14})_.+\.sql$/.exec(file)?.[1] ?? [],
  );
  const newest = versions.sort().at(-1);
  if (!newest) throw new Error(`there are no migrations in ${folder}`);
  return newest;
}
