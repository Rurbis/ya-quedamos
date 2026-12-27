import type { Expense } from "@/lib/expenses/expenses";

/*
 * Another photo of the same ticket cannot be told by its mark. These two find what it may be: before
 * reading it, what was uploaded lately; after reading it, what cost the same on those days.
 */

const DAY = 86_400_000;
const RECENT_DAYS = 2;
const MAX_RECENT = 3;
/** Some write down the day of the ticket, and others the day they remembered. */
const SIMILAR_DAYS = 2;

/** The expenses with a photo that were written down in the last two days, the latest first. */
export const recentTickets = (expenses: readonly Expense[], now: Date): Expense[] =>
  expenses
    .filter(
      ({ receiptPath, createdAt }) =>
        receiptPath !== null && now.getTime() - Date.parse(createdAt) <= RECENT_DAYS * DAY,
    )
    .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, MAX_RECENT);

/** The expense for the same amount on the closest day, if there is one around those days. */
export function similarExpense(
  expenses: readonly Expense[],
  { amountMinor, spentOn }: { amountMinor: number | null; spentOn: string },
): Expense | null {
  const daysTo = (expense: Expense) =>
    Math.abs(Date.parse(expense.spentOn) - Date.parse(spentOn)) / DAY;
  const [closest] = expenses
    .filter((expense) => expense.amountMinor === amountMinor && daysTo(expense) <= SIMILAR_DAYS)
    .toSorted((a, b) => daysTo(a) - daysTo(b));
  return closest ?? null;
}
