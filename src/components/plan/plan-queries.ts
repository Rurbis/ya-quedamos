import { queryCache, type Query } from "@/lib/data/query-cache";
import { loadPlan, loadPlans, type Plan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";

/** Null when the Plan does not exist or the person is not in it. */
export const planQuery = (planId: string): Query<Plan | null> => ({
  key: `plan:${planId}`,
  load: () => loadPlan(createClient(), planId),
});

/** The list brings every Plan whole, so opening one shows it at once. */
export const plansQuery: Query<Plan[]> = {
  key: "plans",
  load: async () => {
    const plans = await loadPlans(createClient());
    for (const plan of plans) queryCache.seed(planQuery(plan.id), plan);
    return plans;
  },
};
