import { execFileSync } from "node:child_process";
import type { Device } from "./accounts";

/**
 * SQL as the owner of the database of the local Supabase (supabase/config.jsonc names its container),
 * for what nobody can do from the app: making the days go by, or making somebody the author.
 */
export const asOwner = (sql: string) =>
  execFileSync(
    "docker",
    ["exec", "supabase_db_ya-quedamos", "psql", "-U", "postgres", "-tAc", sql],
    { encoding: "utf8" },
  );

/** The author of the app sees the panel of the platform (SPEC-platform-admin §3). */
export function makeAuthor({ userId }: Device) {
  asOwner(
    `insert into private.platform_admins (user_id) values ('${userId}') on conflict do nothing`,
  );
}
