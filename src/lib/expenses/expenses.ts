import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { answer } from "@/lib/supabase/answer";
import { sendPushesSoon } from "@/lib/push/send-soon";
import type { Frequency } from "@/lib/recurring/schedule";
import { everyPage } from "@/lib/supabase/every-page";
import type { Database } from "@/lib/supabase/database.types";
import { CATEGORY_IDS, type CategoryId } from "./categories";
import { extraLines, readLines, type Extras } from "./extras";
import type { ExpenseItem } from "./items";

/*
 * The expenses of a Plan. Reading goes straight to the tables, where each person only sees their Plans;
 * changes go through functions of the database, which work out the split again and check that everything
 * adds up (SPEC-ledger §5). All of these throw the library's error: describeError() puts it into words.
 */

type Client = SupabaseClient<Database>;

export const SPLIT_METHODS = ["equal", "exact", "percent", "shares", "items"] as const;
export type SplitMethod = (typeof SPLIT_METHODS)[number];

/** Mirror the rules of the table `expenses`. */
export const MAX_AMOUNT_MINOR = 100_000_000_000;
export const MAX_DESCRIPTION_LENGTH = 60;
export const MAX_NOTE_LENGTH = 500;
export const MAX_SHARES = 99;
export const FIRST_DAY = "2000-01-01";

const expenseSchema = z.pipe(
  z.object({
    id: z.string(),
    description: z.string(),
    amount_minor: z.int(),
    spent_on: z.string(),
    category: z.enum(CATEGORY_IDS),
    notes: z.nullable(z.string()),
    split_method: z.enum(SPLIT_METHODS),
    receipt_path: z.nullable(z.string()),
    created_by_member_id: z.string(),
    version: z.int(),
    created_at: z.string(),
    deleted_at: z.nullable(z.string()),
    deleted_by_member_id: z.nullable(z.string()),
    recurring_id: z.nullable(z.string()),
    expense_payers: z.array(z.object({ member_id: z.string(), amount_minor: z.int() })),
    expense_splits: z.array(
      z.object({
        member_id: z.string(),
        amount_minor: z.int(),
        weight: z.nullable(z.int()),
      }),
    ),
    expense_items: z.array(
      z.object({
        position: z.int(),
        kind: z.string(),
        name: z.string(),
        amount_minor: z.int(),
        expense_item_members: z.array(z.object({ member_id: z.string() })),
      }),
    ),
  }),
  z.transform((row) => ({
    id: row.id,
    description: row.description,
    amountMinor: row.amount_minor,
    /** A day on the calendar, "2026-12-19". */
    spentOn: row.spent_on,
    category: row.category,
    notes: row.notes,
    method: row.split_method,
    /** The photo of the ticket, if it has one. */
    receiptPath: row.receipt_path,
    authorId: row.created_by_member_id,
    /** Grows with each change. Sent back when editing, so that nobody overwrites somebody else. */
    version: row.version,
    createdAt: row.created_at,
    /** When it went to the trash, and who sent it there. */
    deletedAt: row.deleted_at,
    deletedById: row.deleted_by_member_id,
    /** The recurring expense it was written down from, while that one exists. */
    recurringId: row.recurring_id,
    payers: row.expense_payers.map(({ member_id, amount_minor }) => ({
      memberId: member_id,
      amountMinor: amount_minor,
    })),
    /** What each person has to pay, and the share or percentage it comes from. */
    split: row.expense_splits.map(({ member_id, amount_minor, weight }) => ({
      memberId: member_id,
      amountMinor: amount_minor,
      weight,
    })),
    /** `items` and `extras`, only when it is split by item, as they are on the ticket. */
    ...readLines(
      row.expense_items
        .toSorted((a, b) => a.position - b.position)
        .map(({ expense_item_members, ...line }) => ({
          ...line,
          member_ids: expense_item_members.map(({ member_id }) => member_id),
        })),
    ),
  })),
);

export type Expense = z.infer<typeof expenseSchema>;
export type Payer = Expense["payers"][number];

const COLUMNS =
  "id, description, amount_minor, spent_on, category, notes, split_method, receipt_path, " +
  "created_by_member_id, version, created_at, deleted_at, deleted_by_member_id, recurring_id, " +
  "expense_payers (member_id, amount_minor), expense_splits (member_id, amount_minor, weight), " +
  "expense_items (position, kind, name, amount_minor, expense_item_members (member_id))";

export type ExpenseList = { expenses: Expense[]; hasMore: boolean };

/** The expense whose ticket is the same photo, by its mark (receipts/photo-mark.ts). */
export async function findSameTicket(
  client: Client,
  planId: string,
  mark: string,
): Promise<Expense | null> {
  const rows = await answer(
    client.rpc("find_same_ticket", { plan_id: planId, mark }).select(COLUMNS),
  );
  return z.array(expenseSchema).parse(rows)[0] ?? null;
}

/** The latest expenses of a Plan, by the day they were made. */
export async function loadExpenses(
  client: Client,
  planId: string,
  limit: number,
): Promise<ExpenseList> {
  const rows = await answer(
    client
      .from("expenses")
      .select(COLUMNS)
      .eq("plan_id", planId)
      .is("deleted_at", null)
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .limit(limit + 1),
  );
  const expenses = z.array(expenseSchema).parse(rows);
  return { expenses: expenses.slice(0, limit), hasMore: expenses.length > limit };
}

/** Every expense of a Plan that is not in the trash, the latest first: for the charts and the files. */
export const loadAllExpenses = (client: Client, planId: string): Promise<Expense[]> =>
  everyPage(async (from, to) =>
    z
      .array(expenseSchema)
      .parse(
        await answer(
          client
            .from("expenses")
            .select(COLUMNS)
            .eq("plan_id", planId)
            .is("deleted_at", null)
            .order("spent_on", { ascending: false })
            .order("created_at", { ascending: false })
            .order("id")
            .range(from, to),
        ),
      ),
  );

/** The last hundred that went to the trash, the latest one first. */
export async function loadTrash(client: Client, planId: string): Promise<Expense[]> {
  const rows = await answer(
    client
      .from("expenses")
      .select(COLUMNS)
      .eq("plan_id", planId)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false })
      .limit(100),
  );
  return z.array(expenseSchema).parse(rows);
}

/** What an expense means for one person. */
export function stakeOf({ payers, split }: Pick<Expense, "payers" | "split">, memberId: string) {
  const paidMinor = payers.find((payer) => payer.memberId === memberId)?.amountMinor ?? 0;
  const part = split.find((share) => share.memberId === memberId);
  return {
    paidMinor,
    partMinor: part?.amountMinor ?? 0,
    /** Positive: they lent it. Negative: they owe it. */
    netMinor: paidMinor - (part?.amountMinor ?? 0),
    takesPart: paidMinor > 0 || part !== undefined,
  };
}

export type Stake = ReturnType<typeof stakeOf>;

// ── Changes ─────────────────────────────────────────────────────────────────────────────────────

export type ExpenseDetails = {
  description: string;
  amountMinor: number;
  spentOn: string;
  category: CategoryId;
  notes: string | null;
  method: SplitMethod;
  payers: readonly Payer[];
  /** 1 in equal parts, minor units, hundredths of a percent or shares. Nothing when it is by item. */
  split: readonly { memberId: string; value: number }[];
  /** Who had what. Only when it is by item. */
  items: readonly ExpenseItem[];
  /** The discount, the tip and the rest of the bill. Only when it is by item. */
  extras: Extras;
  receiptPath: string | null;
};

/** What an expense is, without its day and its photo: also what a recurring expense keeps. */
export const partArguments = (details: Omit<ExpenseDetails, "spentOn" | "receiptPath">) => ({
  description: details.description,
  amount_minor: details.amountMinor,
  category: details.category,
  // Leaving it out is how the generated types say "none".
  ...(details.notes !== null && { notes: details.notes }),
  split_method: details.method,
  payers: details.payers.map(({ memberId, amountMinor }) => ({
    member_id: memberId,
    amount_minor: amountMinor,
  })),
  split: details.split.map(({ memberId, value }) => ({ member_id: memberId, value })),
  ...(details.method === "items" && {
    items: [
      ...details.items.map(({ name, amountMinor, memberIds }) => ({
        name,
        amount_minor: amountMinor,
        member_ids: [...memberIds],
      })),
      ...extraLines(details.extras),
    ],
  }),
});

const toArguments = (details: ExpenseDetails) => ({
  ...partArguments(details),
  spent_on: details.spentOn,
  ...(details.receiptPath !== null && { receipt_path: details.receiptPath }),
});

/**
 * The caller chooses the id: sending the same one again does not repeat the expense. With `repeats`, this
 * one is the first and the next ones are written down on their own.
 */
export async function createExpense(
  client: Client,
  planId: string,
  expenseId: string,
  details: ExpenseDetails,
  repeats: Frequency | null = null,
) {
  await answer(
    client.rpc("create_expense", {
      plan_id: planId,
      expense_id: expenseId,
      ...toArguments(details),
      ...(repeats && { repeats }),
    }),
  );
  sendPushesSoon(client);
}

/** Refuses if somebody else changed it after that version. */
export async function updateExpense(
  client: Client,
  planId: string,
  { id, version }: Pick<Expense, "id" | "version">,
  details: ExpenseDetails,
) {
  await answer(
    client.rpc("update_expense", {
      plan_id: planId,
      expense_id: id,
      version,
      ...toArguments(details),
    }),
  );
}

export async function deleteExpense(client: Client, planId: string, expenseId: string) {
  await answer(client.rpc("delete_expense", { plan_id: planId, expense_id: expenseId }));
}

export async function restoreExpense(client: Client, planId: string, expenseId: string) {
  await answer(client.rpc("restore_expense", { plan_id: planId, expense_id: expenseId }));
}
