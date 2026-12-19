"use client";

import { ChartPie, HandCoins } from "lucide-react";
import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { AmountEntry, TextAreaField, TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { ChipGroup } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { toDay } from "@/lib/dates/format-date";
import { isCategory } from "@/lib/expenses/categories";
import {
  crowdOf,
  describeDraft,
  describePayers,
  describeProblem,
  describeSplit,
  formatPercent,
} from "@/lib/expenses/describe-expense";
import {
  categoryOf,
  draftOf,
  newDraft,
  readDraft,
  type DraftReading,
  type ExpenseDraft,
} from "@/lib/expenses/draft";
import {
  FIRST_DAY,
  MAX_DESCRIPTION_LENGTH,
  MAX_NOTE_LENGTH,
  createExpense,
  updateExpense,
  type Expense,
  type ExpenseDetails,
} from "@/lib/expenses/expenses";
import { formatMoney } from "@/lib/money/format-money";
import type { Plan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { CATEGORY_OPTIONS } from "./expense-icon";
import { PayersSheet, SplitSheet } from "./people-sheets";

const AMOUNT_PROBLEMS: Record<NonNullable<DraftReading["problems"]["amount"]>, string> = {
  missing: "Escribe cuánto fue, por ejemplo 150.50",
  unreadable: "Ese monto no se entiende. Escríbelo así: 1,250.50",
  too_large: "Es demasiado: el máximo son mil millones",
};

/** Brings the chosen category into view, also when the description chose it. */
function useChosenInView(category: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The sheet opens right after this: before that, nothing has a size.
    const frame = requestAnimationFrame(() => {
      const chip = ref.current?.querySelector("input:checked")?.parentElement;
      const row = chip?.parentElement;
      if (!chip || !row) return;
      const { left, width } = chip.getBoundingClientRect();
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      row.scrollBy({
        left: left - row.getBoundingClientRect().left - (row.clientWidth - width) / 2,
        behavior: still ? "instant" : "smooth",
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [category]);
  return ref;
}

type ExpenseSheetProps = LayerState & {
  plan: Plan;
  /** The one to change. Without it, the sheet adds a new one. */
  expense?: Expense;
  onSaved?: (expenseId: string) => void;
};

/**
 * Adds an expense or changes one. What was typed lives as long as this component: give it another `key`
 * to start over.
 */
export function ExpenseSheet({ open, onOpenChange, plan, expense, onSaved }: ExpenseSheetProps) {
  const { currency } = plan;
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const dayRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<"payers" | "split" | null>(null);
  const [tried, setTried] = useState(false);
  const [newId] = useState(() => crypto.randomUUID());
  const task = useTask();

  // Who can take part: those who are in the Plan, and those who already were in this expense.
  const taken = new Set(
    [...(expense?.payers ?? []), ...(expense?.split ?? [])].map(({ memberId }) => memberId),
  );
  const people = plan.members.filter(({ id, status }) => status === "active" || taken.has(id));
  const ids = people.map(({ id }) => id);
  const crowd = crowdOf(plan);

  const [draft, setDraft] = useState<ExpenseDraft>(() =>
    expense ? draftOf(expense, currency) : newDraft(plan.me.id, ids, toDay()),
  );
  const change = (changes: Partial<ExpenseDraft>) =>
    setDraft((current) => ({ ...current, ...changes }));

  // Where they wrote it down it may already be tomorrow.
  const today = toDay();
  const lastDay = expense && expense.spentOn > today ? expense.spentOn : today;
  const reading = readDraft(draft, ids, currency, lastDay);
  const { problems, details } = reading;
  const category = categoryOf(draft);
  const chips = useChosenInView(category);

  const money = (value: number) => formatMoney(value, currency);
  const showsAmountProblem =
    problems.amount !== null && (tried || problems.amount !== "missing") ? problems.amount : null;

  async function save(ready: ExpenseDetails) {
    const client = createClient();
    if (expense) {
      try {
        await updateExpense(client, plan.id, expense, ready);
      } catch (cause) {
        // Maybe somebody else changed it: leave the new version ready behind the sheet.
        void queryCache.refresh();
        throw cause;
      }
    } else {
      await createExpense(client, plan.id, newId, ready);
    }
    await queryCache.refresh();
    onOpenChange(false);
    toast(expense ? "Gasto actualizado" : "Gasto guardado", {
      description: `${ready.description} · ${money(ready.amountMinor)}`,
    });
    onSaved?.(expense?.id ?? newId);
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (task.busy) return;
    setTried(true);
    // Straight to the first thing that needs fixing.
    if (problems.amount) amountRef.current?.focus();
    else if (problems.payers) setStep("payers");
    else if (problems.split) setStep("split");
    else if (problems.day) dayRef.current?.focus();
    else if (details) void task.run(() => save(details));
  }

  const stepState = (name: NonNullable<typeof step>) => ({
    open: step === name,
    onOpenChange: (isOpen: boolean) =>
      setStep((current) => (isOpen ? name : current === name ? null : current)),
    draft,
    reading,
    people,
    crowd,
    currency,
    onChange: change,
  });

  const payers = reading.payers.length > 0 ? reading.payers : [{ memberId: draft.payerId }];
  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={expense ? "Editar gasto" : "Nuevo gasto"}
        footer={
          <div className="flex flex-col gap-2.5">
            <FormError>{task.error}</FormError>
            <Button block type="submit" form={formId} loading={task.busy}>
              {expense ? "Guardar cambios" : "Guardar gasto"}
            </Button>
          </div>
        }
      >
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
          <AmountEntry
            ref={amountRef}
            data-autofocus
            label="Monto del gasto"
            currency={currency}
            maxLength={16}
            value={draft.amount}
            onChange={(event) => change({ amount: event.target.value })}
            help={
              showsAmountProblem
                ? undefined
                : describeDraft(crowd, draft, reading, draft.payerId, currency)
            }
            error={showsAmountProblem ? AMOUNT_PROBLEMS[showsAmountProblem] : undefined}
          />
          <TextField
            label="¿En qué se fue?"
            placeholder="Tacos, gasolina, el súper…"
            autoComplete="off"
            enterKeyHint="done"
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={draft.description}
            onChange={(event) => change({ description: event.target.value })}
          />
          <div ref={chips}>
            <ChipGroup
              legend="Categoría"
              name="category"
              options={CATEGORY_OPTIONS}
              value={category ?? ""}
              onValueChange={(value) => {
                if (isCategory(value)) change({ category: value });
              }}
            />
          </div>
          <ul className="divide-y divide-line border-y border-line">
            <ListRow
              leading={
                <RowIcon>
                  <HandCoins />
                </RowIcon>
              }
              title={describePayers(crowd, payers)}
              description={
                draft.severalPayers && problems.payers ? (
                  <span className="text-danger">
                    {describeProblem(crowd, problems.payers, money)}
                  </span>
                ) : (
                  "Cambiar quién pagó"
                )
              }
              onSelect={() => setStep("payers")}
            />
            <ListRow
              leading={
                <RowIcon>
                  <ChartPie />
                </RowIcon>
              }
              title={describeSplit(crowd, draft.method, reading.split)}
              description={
                problems.split && (problems.split.kind !== "gap" || reading.amountMinor) ? (
                  <span className="text-danger">
                    {describeProblem(
                      crowd,
                      problems.split,
                      draft.method === "percent" ? formatPercent : money,
                    )}
                  </span>
                ) : (
                  "Cambiar cómo se divide"
                )
              }
              onSelect={() => setStep("split")}
            />
          </ul>
          <TextField
            ref={dayRef}
            type="date"
            label="Fecha"
            min={FIRST_DAY}
            max={lastDay}
            value={draft.spentOn}
            onChange={(event) => change({ spentOn: event.target.value })}
            error={problems.day ? "Elige la fecha de hoy o una anterior" : undefined}
          />
          <TextAreaField
            label="Nota"
            placeholder="Algo que convenga recordar (opcional)"
            rows={2}
            maxLength={MAX_NOTE_LENGTH}
            value={draft.notes}
            onChange={(event) => change({ notes: event.target.value })}
          />
        </form>
      </Sheet>
      <PayersSheet {...stepState("payers")} />
      <SplitSheet {...stepState("split")} />
    </>
  );
}
