"use client";

import { CirclePause, CirclePlay, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import { ExpenseIcon } from "@/components/expenses/expense-icon";
import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { cx } from "@/lib/cx";
import { queryCache } from "@/lib/data/query-cache";
import { nameDay, nameDayInside, toDay } from "@/lib/dates/format-date";
import { CATEGORY_NAMES } from "@/lib/expenses/categories";
import { crowdOf, describePayers, describeSplit, nameOf } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import type { Plan } from "@/lib/plans/plans";
import {
  canChangeRecurring,
  deleteRecurring,
  describeRecurring,
  pauseRecurring,
  resumeRecurring,
  type Recurring,
} from "@/lib/recurring/recurring";
import {
  FREQUENCY_NAMES,
  describeSchedule,
  nextOccurrence,
  todayInMexico,
} from "@/lib/recurring/schedule";
import { createClient } from "@/lib/supabase/client";

function Fact({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  return (
    <div className="flex flex-col gap-0.5 py-3">
      <dt className="text-caption font-semibold text-ink-muted">{label}</dt>
      <dd className="text-body wrap-anywhere text-ink">{children}</dd>
    </div>
  );
}

function RecurringFacts({ plan, recurring }: Readonly<{ plan: Plan; recurring: Recurring }>) {
  const crowd = crowdOf(plan);
  const { category, frequency, anchorOn, nextOn, pauseReason, method, items, authorId } = recurring;
  const made = nameDayInside(toDay(new Date(recurring.createdAt)));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3.5 max-xs:flex-wrap">
        <ExpenseIcon category={category} />
        <div className="min-w-0">
          <p className="text-display wrap-anywhere text-brand-ink tabular-nums">
            {formatMoney(recurring.amountMinor, plan.currency)}
          </p>
          <p className="text-body-sm text-ink-muted">
            {CATEGORY_NAMES[category]} · {FREQUENCY_NAMES[frequency]}
          </p>
        </div>
      </div>
      {pauseReason ? (
        <p
          className={cx(
            "flex items-start gap-2.5 rounded-md px-4 py-3 text-body-sm text-ink",
            pauseReason === "paused" ? "bg-brand-tint" : "bg-warning/12",
          )}
        >
          {pauseReason === "paused" ? (
            <CirclePause aria-hidden className="mt-0.5 size-4.5 shrink-0 text-brand-ink" />
          ) : (
            <TriangleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0 text-warning" />
          )}
          <span className="min-w-0">
            {describeRecurring(recurring)}. No se anota hasta que se reanude.
          </span>
        </p>
      ) : null}
      <dl className="divide-y divide-line border-y border-line">
        <Fact label="Cuándo">{describeSchedule(frequency, anchorOn)}</Fact>
        {pauseReason ? null : <Fact label="Siguiente vez">{nameDay(nextOn)}</Fact>}
        <Fact label="Quién paga">{describePayers(crowd, recurring.payers)}</Fact>
        <Fact label="Cómo se divide">
          {method === "items"
            ? `Por artículo · ${items.length === 1 ? "1 artículo" : `${items.length} artículos`}`
            : describeSplit(crowd, method, recurring.split)}
        </Fact>
        {recurring.notes ? (
          <Fact label="Nota">
            <span className="whitespace-pre-line">{recurring.notes}</span>
          </Fact>
        ) : null}
      </dl>
      <p className="text-body-sm text-ink-muted">
        {authorId === crowd.me
          ? `Lo creaste ${made}`
          : `Lo creó ${nameOf(crowd, authorId)} ${made}`}
        . Cada uno se anota a nombre de quien lo creó.
      </p>
    </div>
  );
}

type ActionsProps = { plan: Plan; recurring: Recurring; onGone: () => void };

function ChangeActions({ plan, recurring, onGone }: Readonly<ActionsProps>) {
  const task = useTask();
  const removal = useTask();
  const [asking, setAsking] = useState(false);
  // Another one each time it opens: an edit that was left halfway must not come back.
  const [edit, setEdit] = useState({ open: false, count: 0 });
  const paused = recurring.pausedAt !== null;

  const toggle = () =>
    void task.run(async () => {
      const client = createClient();
      if (paused) {
        await resumeRecurring(client, plan.id, recurring.id);
        const next = nextOccurrence(recurring.frequency, recurring.anchorOn, todayInMexico());
        await queryCache.refresh();
        toast("Gasto recurrente reanudado", {
          description: `El siguiente se anota solo ${nameDayInside(next)}.`,
        });
      } else {
        await pauseRecurring(client, plan.id, recurring.id);
        await queryCache.refresh();
        toast("Gasto recurrente en pausa", {
          description: "No se anota hasta que lo reanudes.",
        });
      }
    });

  return (
    <div className="flex flex-col gap-2.5">
      <FormError>{task.error}</FormError>
      <div className="grid gap-2.5 xs:grid-cols-2">
        <Button
          variant="secondary"
          icon={paused ? <CirclePlay aria-hidden /> : <CirclePause aria-hidden />}
          loading={task.busy}
          onClick={toggle}
        >
          {paused ? "Reanudar" : "Pausar"}
        </Button>
        <Button
          icon={<Pencil aria-hidden />}
          onClick={() => setEdit(({ count }) => ({ open: true, count: count + 1 }))}
        >
          Editar
        </Button>
      </div>
      <Button
        variant="quiet"
        icon={<Trash2 aria-hidden />}
        onClick={() => {
          removal.clearError();
          setAsking(true);
        }}
      >
        Eliminar
      </Button>
      <ExpenseSheet
        key={edit.count}
        open={edit.open}
        onOpenChange={(open) => setEdit(({ count }) => ({ open, count }))}
        plan={plan}
        recurring={recurring}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="¿Eliminar este gasto recurrente?"
        description="Deja de repetirse. Los gastos que ya se anotaron se quedan como están."
        confirmLabel="Eliminar"
        destructive
        loading={removal.busy}
        error={removal.error}
        onConfirm={() =>
          void removal.run(async () => {
            await deleteRecurring(createClient(), plan.id, recurring.id);
            setAsking(false);
            onGone();
            await queryCache.refresh();
            toast("Gasto recurrente eliminado", {
              description: "Los que ya se anotaron se quedan.",
            });
          })
        }
      />
    </div>
  );
}

/** Everything about one recurring expense, and what this person can do with it. */
export function RecurringSheet({
  open,
  onOpenChange,
  plan,
  recurring,
}: Readonly<LayerState & { plan: Plan; recurring: Recurring | undefined }>) {
  const close = () => onOpenChange(false);
  const crowd = crowdOf(plan);
  const actions = recurring ? (
    canChangeRecurring(plan, recurring) ? (
      <ChangeActions plan={plan} recurring={recurring} onGone={close} />
    ) : (
      <p className="text-body-sm text-ink-muted">
        {plan.isReadOnly
          ? "El Plan está archivado: nada se puede cambiar."
          : `Solo ${nameOf(crowd, recurring.authorId)}, que lo creó, o un admin lo puede cambiar.`}
      </p>
    )
  ) : null;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={<span className="wrap-anywhere">{recurring?.description ?? "Gasto recurrente"}</span>}
      footer={actions}
      readOnly
    >
      {recurring ? <RecurringFacts plan={plan} recurring={recurring} /> : null}
    </Sheet>
  );
}
