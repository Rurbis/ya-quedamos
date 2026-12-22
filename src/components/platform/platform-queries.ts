import type { Query } from "@/lib/data/query-cache";
import { amIPlatformAdmin, loadOverview, type Overview } from "@/lib/platform/platform";
import { createClient } from "@/lib/supabase/client";

/** Null for anybody who is not the author. */
export const platformQuery: Query<Overview | null> = {
  key: "platform",
  load: () => loadOverview(createClient()),
};

/** Whether Ajustes shows the way to the panel. It does not change while the app is open. */
export const platformAdminQuery: Query<boolean> = {
  key: "platform:me",
  load: () => amIPlatformAdmin(createClient()),
  freshMs: 10 * 60_000,
};
