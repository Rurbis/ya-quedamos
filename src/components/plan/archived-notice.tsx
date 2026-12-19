"use client";

import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { reopenPlan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { usePlan } from "./plan-provider";

/** Says that the Plan can only be read, and lets an admin open it again. Nothing while it is open. */
export function ArchivedNotice() {
  const { id, isArchived, me } = usePlan();
  const task = useTask();
  if (!isArchived) return null;

  return (
    <section
      aria-label="Plan archivado"
      className="flex flex-col gap-3 rounded-[1.5rem] bg-brand-tint px-4 py-3.5 inset-ring-[1.5px] inset-ring-brand-ink/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-40 text-body-sm text-ink">
          <b className="font-semibold">Este Plan está archivado.</b> Se puede ver, pero no cambiar.
        </p>
        {me.role === "admin" ? (
          <Button
            size="sm"
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await reopenPlan(createClient(), id);
                await queryCache.refresh();
                toast("El Plan está abierto otra vez");
              })
            }
          >
            Reabrir
          </Button>
        ) : null}
      </div>
      <FormError>{task.error}</FormError>
    </section>
  );
}
