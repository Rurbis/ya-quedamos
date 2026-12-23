"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { ListCard, ListRow } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { deletePlanForever, restorePlan, type Plan } from "@/lib/plans/plans";
import { describeTrashed } from "@/lib/plans/trash";
import { createClient } from "@/lib/supabase/client";
import { PlanEmoji } from "./plan-emoji";

/** The way back and the way out of one deleted Plan. Only an admin has them. */
function TrashActions({ plan }: Readonly<{ plan: Plan }>) {
  const task = useTask();
  const [asking, setAsking] = useState(false);

  const change = (action: typeof restorePlan, notice: string) =>
    task.run(async () => {
      await action(createClient(), plan.id);
      await queryCache.refresh();
      toast(notice);
    });

  return (
    <>
      <div className="flex flex-col items-start gap-1 sm:flex-row sm:gap-2">
        <Button
          size="sm"
          variant="secondary"
          icon={<RotateCcw aria-hidden />}
          loading={task.busy && !asking}
          onClick={() => void change(restorePlan, "El Plan está de vuelta en Tus Planes")}
        >
          Recuperar
        </Button>
        <Button
          size="sm"
          variant="quiet"
          icon={<Trash2 aria-hidden />}
          className="text-danger max-sm:-ml-4"
          onClick={() => {
            task.clearError();
            setAsking(true);
          }}
        >
          Borrar para siempre
        </Button>
      </div>
      {asking ? null : <FormError>{task.error}</FormError>}
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`¿Borrar «${plan.name}» para siempre?`}
        description="Desaparece para todos sus miembros. No se puede deshacer."
        confirmLabel="Borrar para siempre"
        destructive
        loading={task.busy}
        error={task.error}
        onConfirm={() => void change(deletePlanForever, "El Plan se borró para siempre")}
      />
    </>
  );
}

/** The deleted Plans, the last one first, with the days that each one has left. */
export function PlanTrash({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const time = ({ trashedAt }: Plan) => new Date(trashedAt ?? 0).getTime();
  return (
    <ListCard>
      <ul className="divide-y divide-line">
        {[...plans]
          .sort((a, b) => time(b) - time(a))
          .map((plan) => (
            <ListRow
              key={plan.id}
              leading={<PlanEmoji>{plan.emoji}</PlanEmoji>}
              title={plan.name}
              description={
                plan.me.role === "admin"
                  ? describeTrashed(plan.trashedAt ?? "")
                  : `${describeTrashed(plan.trashedAt ?? "")}. Un admin lo puede recuperar.`
              }
              wrap
              footer={plan.me.role === "admin" ? <TrashActions plan={plan} /> : null}
            />
          ))}
      </ul>
    </ListCard>
  );
}
