"use client";

import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { reopenPlan, restorePlan, type Plan } from "@/lib/plans/plans";
import { describeTrashed } from "@/lib/plans/trash";
import { createClient } from "@/lib/supabase/client";
import { usePlan } from "./plan-provider";

/** What to say about a Plan that can only be read, and the way back for an admin. */
function describeReadOnly({ status, trashedAt, me }: Plan) {
  if (status === "archived") {
    return {
      name: "Plan archivado",
      title: "Este Plan está archivado.",
      text: "Se puede ver, pero no cambiar.",
      action: "Reabrir",
      change: reopenPlan,
      done: "El Plan está abierto otra vez",
    };
  }
  if (trashedAt === null) return null;
  const hint = me.role === "admin" ? "" : " Un admin lo puede recuperar.";
  return {
    name: "Plan en la papelera",
    title: "Este Plan está en la papelera.",
    text: `${describeTrashed(trashedAt)}.${hint}`,
    action: "Recuperar",
    change: restorePlan,
    done: "El Plan está de vuelta en Tus Planes",
  };
}

/** Says that the Plan can only be read, and lets an admin open it again. Nothing while it is open. */
export function ReadOnlyNotice() {
  const plan = usePlan();
  const task = useTask();
  const notice = describeReadOnly(plan);
  if (!notice) return null;
  const { name, title, text, action, change, done } = notice;

  return (
    <section
      aria-label={name}
      className="flex flex-col gap-3 rounded-[1.5rem] bg-brand-tint px-4 py-3.5 inset-ring-[1.5px] inset-ring-brand-ink/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-40 text-body-sm text-ink">
          <b className="font-semibold">{title}</b> {text}
        </p>
        {plan.me.role === "admin" ? (
          <Button
            size="sm"
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await change(createClient(), plan.id);
                await queryCache.refresh();
                toast(done);
              })
            }
          >
            {action}
          </Button>
        ) : null}
      </div>
      <FormError>{task.error}</FormError>
    </section>
  );
}
