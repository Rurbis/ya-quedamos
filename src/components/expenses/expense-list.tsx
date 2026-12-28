"use client";

import { Check, Receipt, RotateCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { usePlan } from "@/components/plan/plan-provider";
import { accountQuery, MAX_ACCOUNT_LINES } from "@/components/settlements/settlement-queries";
import { RowAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow, ListSection } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { queryCache } from "@/lib/data/query-cache";
import { groupByDay, nameDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import { crowdOf, describePayers, describeStake } from "@/lib/expenses/describe-expense";
import { stakeOf, type Expense } from "@/lib/expenses/expenses";
import { formatMoney } from "@/lib/money/format-money";
import { coveredParts } from "@/lib/settlements/covered-parts";
import { ExpenseDetailsSheet } from "./expense-details-sheet";
import { ExpenseIcon } from "./expense-icon";
import { PAGE_SIZE, expensesQuery } from "./expense-queries";

/** What an expense did to the balance of whoever looks at it, and whether it is already paid. */
function Stake({ expense, coveredMinor }: Readonly<{ expense: Expense; coveredMinor?: number }>) {
  const { me, currency } = usePlan();
  const { label, tone, amountMinor, ofMinor, isPaid } = describeStake(
    stakeOf(expense, me.id),
    coveredMinor,
  );
  if (amountMinor === undefined) {
    return <span className="text-caption text-ink-muted">{label}</span>;
  }
  return (
    <RowAmount
      label={
        isPaid ? (
          <span className="inline-flex items-center gap-1">
            <Check aria-hidden className="size-3.5" />
            {label}
          </span>
        ) : (
          label
        )
      }
      amountMinor={amountMinor}
      ofMinor={ofMinor}
      currency={currency}
      tone={tone}
    />
  );
}

/** The expenses of the Plan by day, the latest first. */
export function ExpenseList({
  freshId,
  onAdd,
}: Readonly<{
  /** The one that was just added, so its row drops into place. */
  freshId: string | null;
  onAdd: () => void;
}>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query = expensesQuery(plan.id, limit);
  const { data, error } = useQuery(query);
  // The payments of whoever looks at it say which expenses are already paid. Without them, the list
  // still says what each expense was.
  const { me } = plan;
  const account = useQuery(accountQuery(plan.id, me.id, MAX_ACCOUNT_LINES));
  const covered = useMemo(
    () => (account.data ? coveredParts(account.data, me.balanceMinor) : null),
    [account.data, me.balanceMinor],
  );
  // A notice opens one: /planes/<id>?gasto=<expense id>. The address keeps it, so Back opens it again.
  const linked = useSearchParams().get("gasto");
  const [chosenId, setChosenId] = useState<string | null>(linked);
  const [showing, setShowing] = useState(linked !== null);

  if (!data || (!covered && account.error === undefined)) {
    if (error === undefined) return <ListSkeleton label="Cargando los gastos" />;
    return (
      <ErrorState
        title="No pudimos cargar los gastos"
        description={describeError(error)}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => void queryCache.load(query)}
          >
            Reintentar
          </Button>
        }
      />
    );
  }

  const { expenses, hasMore } = data;
  const chosen = expenses.find(({ id }) => id === chosenId);
  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={<Receipt />}
        title="Aquí van los gastos"
        description={
          plan.isReadOnly
            ? "Este Plan se archivó sin gastos."
            : "Anota el primero y hacemos las cuentas por ustedes."
        }
        action={
          plan.isReadOnly ? null : (
            <Button variant="secondary" onClick={onAdd}>
              Anotar el primero
            </Button>
          )
        }
      />
    );
  }

  function showMore() {
    const next = limit + PAGE_SIZE;
    // What is on the screen stays there while the longer list loads.
    if (data) queryCache.seed(expensesQuery(plan.id, next), data);
    setLimit(next);
  }

  return (
    <>
      <ListCard>
        {groupByDay(expenses, ({ spentOn }) => spentOn).map(({ day, items }) => (
          <ListSection key={day} title={nameDay(day)}>
            {items.map((expense) => (
              <ListRow
                key={expense.id}
                fresh={expense.id === freshId}
                leading={<ExpenseIcon category={expense.category} />}
                title={expense.description}
                // The amount goes first: a long name must not push it out of the line.
                description={`${formatMoney(expense.amountMinor, plan.currency)} · ${describePayers(crowd, expense.payers)}`}
                trailing={<Stake expense={expense} coveredMinor={covered?.get(expense.id)} />}
                onSelect={() => {
                  setChosenId(expense.id);
                  setShowing(true);
                }}
              />
            ))}
          </ListSection>
        ))}
      </ListCard>
      {hasMore ? (
        <Button variant="secondary" block onClick={showMore}>
          Ver más gastos
        </Button>
      ) : null}
      <ExpenseDetailsSheet
        // One that is no longer on the list (deleted, or too old) leaves the Plan as it is.
        open={showing && chosen !== undefined}
        onOpenChange={setShowing}
        plan={plan}
        expense={chosen}
        coveredMinor={chosen && covered?.get(chosen.id)}
      />
    </>
  );
}
