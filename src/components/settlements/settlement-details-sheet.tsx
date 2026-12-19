"use client";

import { useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { StatusBadge, type Status } from "@/components/ui/status-badge";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { nameDayInside, toDay } from "@/lib/dates/format-date";
import { crowdOf } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import {
  describeHistory,
  describePayment,
  describeStatus,
} from "@/lib/settlements/describe-settlement";
import { canAnswer, canCancel } from "@/lib/settlements/settle-plan";
import { cancelSettlement, type Settlement } from "@/lib/settlements/settlements";
import { createClient } from "@/lib/supabase/client";
import { AnswerSettlement } from "./answer-settlement";

const BADGES: Readonly<Record<Settlement["status"], Status>> = {
  pending: "awaiting",
  confirmed: "confirmed",
  rejected: "rejected",
};

function CancelAction({
  settlement,
  onGone,
}: Readonly<{ settlement: Settlement; onGone: () => void }>) {
  const plan = usePlan();
  const task = useTask();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        block
        onClick={() => {
          task.clearError();
          setAsking(true);
        }}
      >
        Cancelar este pago
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="¿Cancelar este pago?"
        description={
          settlement.status === "confirmed"
            ? "Deja de contar, y los saldos vuelven a como estaban antes de él. Queda en el historial."
            : "Ya no habrá que confirmarlo. Queda en el historial."
        }
        confirmLabel="Cancelar el pago"
        cancelLabel="Dejarlo"
        destructive
        loading={task.busy}
        error={task.error}
        onConfirm={() =>
          void task.run(async () => {
            await cancelSettlement(createClient(), plan.id, settlement.id);
            await queryCache.refresh();
            setAsking(false);
            onGone();
            toast("Pago cancelado");
          })
        }
      />
    </>
  );
}

/** Everything about one payment, and what this person can do with it. */
export function SettlementDetailsSheet({
  open,
  onOpenChange,
  settlement,
}: Readonly<LayerState & { settlement: Settlement | undefined }>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const close = () => onOpenChange(false);
  const answers = settlement !== undefined && canAnswer(plan, settlement);
  // Whoever can say that it did not arrive has no use for a second way to undo it.
  const cancels = settlement !== undefined && !answers && canCancel(plan, settlement);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="wrap-anywhere">
          {settlement ? describePayment(crowd, settlement) : "Pago"}
        </span>
      }
      footer={
        settlement && (answers || cancels) ? (
          <div className="flex flex-col gap-2.5">
            {answers ? (
              <AnswerSettlement key={settlement.id} settlement={settlement} onAnswered={close} />
            ) : null}
            {cancels ? (
              <CancelAction key={settlement.id} settlement={settlement} onGone={close} />
            ) : null}
          </div>
        ) : null
      }
      readOnly
    >
      {settlement ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-display wrap-anywhere text-brand-ink tabular-nums">
            {formatMoney(settlement.amountMinor, plan.currency)}
          </p>
          <StatusBadge status={BADGES[settlement.status]} />
          <p className="text-body-sm text-ink-muted">
            {settlement.status === "confirmed"
              ? null
              : `${describeStatus(plan, crowd, settlement)}. `}
            {describeHistory(
              crowd,
              settlement,
              nameDayInside(toDay(new Date(settlement.createdAt))),
            )}
          </p>
        </div>
      ) : null}
    </Sheet>
  );
}
