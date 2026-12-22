import { loadActivity, type ActivityList } from "@/lib/activity/activity";
import type { Query } from "@/lib/data/query-cache";
import {
  loadAllExpenses,
  loadExpenses,
  loadTrash,
  type Expense,
  type ExpenseList,
} from "@/lib/expenses/expenses";
import { createClient } from "@/lib/supabase/client";

/** How many expenses, or lines of the history, each "Ver más" brings. */
export const PAGE_SIZE = 60;

/** The latest ones, up to a limit that grows: a change then reloads everything on the screen at once. */
export const expensesQuery = (planId: string, limit: number): Query<ExpenseList> => ({
  key: `expenses:${planId}:${limit}`,
  load: () => loadExpenses(createClient(), planId, limit),
});

/** Every expense that is not in the trash: the charts and the files of a Plan add them up. */
export const allExpensesQuery = (planId: string): Query<Expense[]> => ({
  key: `all-expenses:${planId}`,
  load: () => loadAllExpenses(createClient(), planId),
});

export const trashQuery = (planId: string): Query<Expense[]> => ({
  key: `trash:${planId}`,
  load: () => loadTrash(createClient(), planId),
});

export const activityQuery = (planId: string, limit: number): Query<ActivityList> => ({
  key: `activity:${planId}:${limit}`,
  load: () => loadActivity(createClient(), planId, limit),
});
