"use client";

import { Pencil, Repeat, RotateCcw, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { MemberAvatar } from "@/components/plan/plan-members";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { SavedTicketRow } from "@/components/receipts/ticket-row";
import { recurringQuery } from "@/components/recurring/recurring-queries";
import { Amount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { nameDay, nameDayInside, toDay } from "@/lib/dates/format-date";
import { CATEGORY_NAMES } from "@/lib/expenses/categories";
import {
  SPLIT_NAMES,
  canChange,
  crowdOf,
  describeCovered,
  formatPercent,
  nameGroup,
  nameOf,
  type Crowd,
} from "@/lib/expenses/describe-expense";
import {
  deleteExpense,
  restoreExpense,
  stakeOf,
  type Expense,
  type SplitMethod,
} from "@/lib/expenses/expenses";
import { listExtras } from "@/lib/expenses/extras";
import { sumItems } from "@/lib/expenses/items";
import { formatMoney } from "@/lib/money/format-money";
import { planPath } from "@/lib/plans/plan-path";
import type { Plan } from "@/lib/plans/plans";
import { describeRecurring } from "@/lib/recurring/recurring";
import { FREQUENCY_NAMES } from "@/lib/recurring/schedule";
import { createClient } from "@/lib/supabase/client";
import { ExpenseIcon } from "./expense-icon";
import { ExpenseSheet } from "./expense-sheet";

/** "Lo registraste hoy", "Lo eliminó Ana el 14 de diciembre". */
function whoAndWhen(crowd: Crowd, memberId: string, at: string, verbs: readonly [string, string]) {
  const day = nameDayInside(toDay(new Date(at)));
  return memberId === crowd.me
    ? `Lo ${verbs[0]} ${day}`
    : `Lo ${verbs[1]} ${nameOf(crowd, memberId)} ${day}`;
}

/** What the part of somebody comes from, when it is not the same for everybody. */
function describeWeight(method: SplitMethod, weight: number | null): string | undefined {
  if (weight === null || method === "equal" || method === "exact") return undefined;
  if (method === "percent") return formatPercent(weight);
  return weight === 1 ? "1 porción" : `${weight} porciones`;
}

/** "Se repite cada mes", leading to where it is changed, while the recurring expense exists. */
function RepeatsRow({ planId, recurringId }: Readonly<{ planId: string; recurringId: string }>) {
  const recurring = useQuery(recurringQuery(planId)).data?.find(({ id }) => id === recurringId);
  if (!recurring) return null;
  return (
    <ul className="border-y border-line">
      <ListRow
        leading={
          <RowIcon>
            <Repeat />
          </RowIcon>
        }
        title={`Se repite ${FREQUENCY_NAMES[recurring.frequency].toLowerCase()}`}
        description={describeRecurring(recurring)}
        href={`${planPath(planId, "ajustes")}#recurrentes`}
        wrap
      />
    </ul>
  );
}

function People({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section>
      <h3 className="text-caption font-semibold text-ink-muted">{title}</h3>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  );
}

type FactsProps = {
  plan: Plan;
  expense: Expense;
  /** How much of it the payments of whoever looks at it already cover. */
  coveredMinor?: number;
};

function ExpenseFacts({ plan, expense, coveredMinor = 0 }: Readonly<FactsProps>) {
  const { currency, members } = plan;
  const { category, spentOn, payers, split, items, method, notes, deletedAt, deletedById } =
    expense;
  const extras =
    items.length > 0 ? listExtras(expense.extras, sumItems(items), expense.amountMinor) : [];
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));
  const crowd = crowdOf(plan);
  const covered = describeCovered(stakeOf(expense, crowd.me), coveredMinor, currency);

  // In order of arrival, as everywhere else: the database gives them in any order.
  const inOrder = <T extends { memberId: string }>(list: readonly T[]) =>
    members.flatMap((member) => {
      const item = list.find(({ memberId }) => memberId === member.id);
      return item ? [{ member, item }] : [];
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3.5 max-xs:flex-wrap">
        <ExpenseIcon category={category} />
        <div className="min-w-0">
          <p className="text-display wrap-anywhere text-brand-ink tabular-nums">
            {formatMoney(expense.amountMinor, currency)}
          </p>
          <p className="text-body-sm text-ink-muted">
            {CATEGORY_NAMES[category]} · {nameDay(spentOn)}
          </p>
        </div>
      </div>
      {covered ? <p className="text-body-sm text-ink">{covered}</p> : null}
      <People title={payers.length === 1 ? "Pagó" : "Pagaron"}>
        {inOrder(payers).map(({ member, item }) => (
          <ListRow
            key={member.id}
            leading={<MemberAvatar member={member} photos={photos} />}
            title={nameOf(crowd, member.id)}
            trailing={<Amount amountMinor={item.amountMinor} currency={currency} />}
          />
        ))}
      </People>
      <People title={`Le toca a cada quien · ${SPLIT_NAMES[method]}`}>
        {inOrder(split).map(({ member, item }) => (
          <ListRow
            key={member.id}
            leading={<MemberAvatar member={member} photos={photos} />}
            title={nameOf(crowd, member.id)}
            description={describeWeight(method, item.weight)}
            trailing={<Amount amountMinor={item.amountMinor} currency={currency} />}
          />
        ))}
      </People>
      {items.length > 0 ? (
        <People title={items.length === 1 ? "1 artículo" : `${items.length} artículos`}>
          {items.map((item, place) => (
            <ListRow
              key={place}
              title={item.name}
              description={nameGroup(
                crowd,
                inOrder(item.memberIds.map((memberId) => ({ memberId }))).map(
                  ({ member }) => member.id,
                ),
              )}
              trailing={<Amount amountMinor={item.amountMinor} currency={currency} />}
              wrap
            />
          ))}
        </People>
      ) : null}
      {extras.length > 0 ? (
        <People title="Además de los artículos">
          {extras.map(({ label, amountMinor }) => (
            <ListRow
              key={label}
              title={label}
              trailing={<Amount amountMinor={amountMinor} currency={currency} signed />}
              wrap
            />
          ))}
        </People>
      ) : null}
      {expense.receiptPath ? (
        <ul className="border-y border-line">
          <SavedTicketRow path={expense.receiptPath} />
        </ul>
      ) : null}
      {expense.recurringId && !deletedAt ? (
        <RepeatsRow planId={plan.id} recurringId={expense.recurringId} />
      ) : null}
      {notes ? (
        <section>
          <h3 className="text-caption font-semibold text-ink-muted">Nota</h3>
          <p className="mt-1 text-body wrap-anywhere whitespace-pre-line text-ink">{notes}</p>
        </section>
      ) : null}
      <p className="text-body-sm text-ink-muted">
        {deletedAt && deletedById
          ? whoAndWhen(crowd, deletedById, deletedAt, ["eliminaste", "eliminó"])
          : whoAndWhen(crowd, expense.authorId, expense.createdAt, ["registraste", "registró"])}
      </p>
    </div>
  );
}

type ActionsProps = { plan: Plan; expense: Expense; onGone: () => void };

function ChangeActions({ plan, expense, onGone }: Readonly<ActionsProps>) {
  const task = useTask();
  const [asking, setAsking] = useState(false);
  // Another one each time it opens: an edit that was left halfway must not come back.
  const [edit, setEdit] = useState({ open: false, count: 0 });

  return (
    <div className="grid gap-2.5 xs:grid-cols-2">
      <Button
        variant="secondary"
        icon={<Trash2 aria-hidden />}
        onClick={() => {
          task.clearError();
          setAsking(true);
        }}
      >
        Eliminar
      </Button>
      <Button
        icon={<Pencil aria-hidden />}
        onClick={() => setEdit(({ count }) => ({ open: true, count: count + 1 }))}
      >
        Editar
      </Button>
      <ExpenseSheet
        key={edit.count}
        open={edit.open}
        onOpenChange={(open) => setEdit(({ count }) => ({ open, count }))}
        plan={plan}
        expense={expense}
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="¿Eliminar este gasto?"
        description="Deja de contar en los saldos de todos. Se queda en la papelera, y un admin lo puede restaurar."
        confirmLabel="Eliminar"
        destructive
        loading={task.busy}
        error={task.error}
        onConfirm={() =>
          void task.run(async () => {
            await deleteExpense(createClient(), plan.id, expense.id);
            setAsking(false);
            onGone();
            await queryCache.refresh();
            toast("Gasto eliminado", { description: "Está en la papelera, en Actividad." });
          })
        }
      />
    </div>
  );
}

function RestoreAction({ plan, expense, onGone }: Readonly<ActionsProps>) {
  const task = useTask();
  return (
    <div className="flex flex-col gap-2.5">
      <FormError>{task.error}</FormError>
      <Button
        block
        icon={<RotateCcw aria-hidden />}
        loading={task.busy}
        onClick={() =>
          void task.run(async () => {
            await restoreExpense(createClient(), plan.id, expense.id);
            onGone();
            await queryCache.refresh();
            toast("Gasto restaurado", { description: "Ya cuenta otra vez en los saldos." });
          })
        }
      >
        Restaurar
      </Button>
    </div>
  );
}

/** Everything about one expense, and what this person can do with it. */
export function ExpenseDetailsSheet({
  open,
  onOpenChange,
  plan,
  expense,
  coveredMinor,
}: Readonly<LayerState & Omit<FactsProps, "expense"> & { expense: Expense | undefined }>) {
  const close = () => onOpenChange(false);
  const actions = expense ? (
    canChange(plan, expense) ? (
      <ChangeActions plan={plan} expense={expense} onGone={close} />
    ) : expense.deletedAt && plan.me.role === "admin" && !plan.isReadOnly ? (
      <RestoreAction plan={plan} expense={expense} onGone={close} />
    ) : null
  ) : null;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={<span className="wrap-anywhere">{expense?.description ?? "Gasto"}</span>}
      footer={actions}
      readOnly
    >
      {expense ? <ExpenseFacts plan={plan} expense={expense} coveredMinor={coveredMinor} /> : null}
    </Sheet>
  );
}
