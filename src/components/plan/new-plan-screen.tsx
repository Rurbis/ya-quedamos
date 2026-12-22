"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { forgetDraftName, readDraftName } from "@/lib/plans/plan-name";
import { planPath } from "@/lib/plans/plan-path";
import { createPlan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { NEW_PLAN, PlanForm } from "./plan-form";

const neverChanges = () => () => {};

export function NewPlanScreen() {
  const router = useRouter();
  // The name that they wrote on the landing page, if they come from there.
  const name = useSyncExternalStore(neverChanges, readDraftName, () => "");
  return (
    <div className="px-4 pt-5">
      <PlanForm
        key={name}
        details={{ ...NEW_PLAN, name }}
        submitLabel="Crear Plan"
        onSave={async (details) => {
          const id = await createPlan(createClient(), details);
          forgetDraftName();
          // "Back" from the new Plan goes to the list, not to this form.
          router.replace(planPath(id));
          return "leaving";
        }}
      />
    </div>
  );
}
