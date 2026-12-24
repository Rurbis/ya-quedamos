"use client";

import { useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import { describePayment } from "@/lib/settlements/describe-settlement";
import { answerSettlement, type Settlement } from "@/lib/settlements/settlements";
import { createClient } from "@/lib/supabase/client";

/** Says whether a payment arrived. Only for who can answer it: see canAnswer(). */
export function AnswerSettlement({
  settlement,
  onBrand = false,
  onAnswered,
}: Readonly<{
  settlement: Settlement;
  /** On a violet card. */
  onBrand?: boolean;
  /** Once the answer shows. This may be gone by then, so whoever uses it decides where the focus goes. */
  onAnswered: () => void;
}>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const confirmation = useTask();
  const rejection = useTask();
  const [asking, setAsking] = useState(false);
  const denial = settlement.toId === plan.me.id ? "No me llegó" : "No llegó";

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className={
          onBrand
            ? "absolute has-[p]:static has-[p]:rounded-md has-[p]:bg-surface-raised"
            : "contents"
        }
      >
        <FormError>{confirmation.error}</FormError>
      </div>
      <div className="grid grid-cols-2 gap-2.5 max-xs:grid-cols-1">
        <Button
          size="sm"
          variant={onBrand ? "onBrandOutline" : "secondary"}
          disabled={confirmation.busy}
          onClick={() => {
            rejection.clearError();
            setAsking(true);
          }}
        >
          {denial}
        </Button>
        <Button
          size="sm"
          variant={onBrand ? "onBrand" : "primary"}
          loading={confirmation.busy}
          onClick={() =>
            void confirmation.run(async () => {
              await answerSettlement(createClient(), plan.id, settlement.id, true);
              await queryCache.refresh();
              onAnswered();
              toast("Pago confirmado", {
                description: `${describePayment(crowd, settlement)} · ${formatMoney(settlement.amountMinor, plan.currency)}`,
              });
            })
          }
        >
          Confirmar
        </Button>
      </div>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="¿No llegó este pago?"
        description={`Los saldos se quedan como están, y ${nameOf(crowd, settlement.fromId)} verá que no se confirmó.`}
        confirmLabel={denial}
        cancelLabel="Volver"
        loading={rejection.busy}
        error={rejection.error}
        onConfirm={() =>
          void rejection.run(async () => {
            await answerSettlement(createClient(), plan.id, settlement.id, false);
            await queryCache.refresh();
            setAsking(false);
            onAnswered();
            toast("El pago no se confirmó", { description: "Los saldos siguen igual." });
          })
        }
      />
    </div>
  );
}
