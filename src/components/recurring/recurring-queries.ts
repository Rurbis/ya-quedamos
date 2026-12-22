import type { Query } from "@/lib/data/query-cache";
import { loadRecurring, type Recurring } from "@/lib/recurring/recurring";
import { createClient } from "@/lib/supabase/client";

/** Every recurring expense of a Plan: there are 20 at most. */
export const recurringQuery = (planId: string): Query<Recurring[]> => ({
  key: `recurring:${planId}`,
  load: () => loadRecurring(createClient(), planId),
});
