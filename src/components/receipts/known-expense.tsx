import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { ExpenseIcon } from "@/components/expenses/expense-icon";
import { PAGE_SIZE, expensesQuery } from "@/components/expenses/expense-queries";
import { Amount } from "@/components/ui/amount";
import { ListRow } from "@/components/ui/list";
import { nameDayInside, toDay } from "@/lib/dates/format-date";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import type { Expense } from "@/lib/expenses/expenses";
import type { Plan } from "@/lib/plans/plans";
import { recentTickets, similarExpense } from "@/lib/receipts/known-tickets";
import { TicketSheet } from "./ticket-sheet";

/** Expenses that are already in the Plan and who wrote them down. Each opens its photo, to compare them. */
export function KnownExpenses({
  plan,
  expenses,
}: Readonly<{ plan: Plan; expenses: readonly Expense[] }>) {
  const [photo, setPhoto] = useState({ open: false, path: "" });
  return (
    <>
      <ul>
        {expenses.map(
          ({ id, authorId, category, createdAt, description, amountMinor, receiptPath }) => {
            const author =
              authorId === plan.me.id
                ? "Lo anotaste tú"
                : `Lo anotó ${nameOf(crowdOf(plan), authorId)}`;
            return (
              <ListRow
                key={id}
                leading={<ExpenseIcon category={category} />}
                title={description}
                description={`${author} ${nameDayInside(toDay(new Date(createdAt)))}`}
                trailing={<Amount amountMinor={amountMinor} currency={plan.currency} />}
                wrap
                onSelect={
                  receiptPath ? () => setPhoto({ open: true, path: receiptPath }) : undefined
                }
              />
            );
          },
        )}
      </ul>
      {photo.path ? (
        <TicketSheet
          open={photo.open}
          onOpenChange={(open) => setPhoto(({ path }) => ({ open, path }))}
          ticket={photo.path}
        />
      ) : null}
    </>
  );
}

/** What the others already uploaded: another photo of the same ticket cannot be recognized. */
export function RecentTickets({ plan }: Readonly<{ plan: Plan }>) {
  const { data } = useQuery(expensesQuery(plan.id, PAGE_SIZE));
  const recent = recentTickets(data?.expenses ?? [], new Date());
  if (recent.length === 0) return null;
  return (
    <section className="flex flex-col">
      <h3 className="text-body font-semibold text-ink">¿Ya está aquí?</h3>
      <p className="text-body-sm text-ink-muted">
        Tickets que subieron al Plan hace poco. Toca uno para ver su foto.
      </p>
      <KnownExpenses plan={plan} expenses={recent} />
    </section>
  );
}

/** Says when the Plan already has an expense like the one that was just read. */
export function SimilarExpense({
  plan,
  amountMinor,
  spentOn,
}: Readonly<{ plan: Plan; amountMinor: number | null; spentOn: string }>) {
  const { data } = useQuery(expensesQuery(plan.id, PAGE_SIZE));
  const similar = similarExpense(data?.expenses ?? [], { amountMinor, spentOn });
  return (
    // Always in the page, so that screen readers notice what comes in later.
    <div role="status" className="empty:absolute">
      {similar ? (
        <div className="rounded-md bg-panel px-4 pt-3 pb-1">
          <p className="text-body-sm font-semibold text-ink">
            Ya hay un gasto por el mismo monto y de esos días. Revisa que no sea este.
          </p>
          <KnownExpenses plan={plan} expenses={[similar]} />
        </div>
      ) : null}
    </div>
  );
}
