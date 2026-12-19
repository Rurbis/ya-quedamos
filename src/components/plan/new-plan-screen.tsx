"use client";

import { useRouter } from "next/navigation";
import { planPath } from "@/lib/plans/plan-path";
import { createPlan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { PlanForm } from "./plan-form";

export function NewPlanScreen() {
  const router = useRouter();
  return (
    <div className="px-4 pt-5">
      <PlanForm
        submitLabel="Crear Plan"
        onSave={async (details) => {
          // "Back" from the new Plan goes to the list, not to this form.
          router.replace(planPath(await createPlan(createClient(), details)));
          return "leaving";
        }}
      />
    </div>
  );
}
