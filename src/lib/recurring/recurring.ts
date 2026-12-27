import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { nameDayInside } from "@/lib/dates/format-date";
import { CATEGORY_IDS } from "@/lib/expenses/categories";
import {
  SPLIT_METHODS,
  partArguments,
  type Expense,
  type ExpenseDetails,
} from "@/lib/expenses/expenses";
import { readLines } from "@/lib/expenses/extras";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";
import { FREQUENCIES, FREQUENCY_NAMES, type Frequency } from "./schedule";

/*
 * The recurring expenses of a Plan (SPEC-recurring §5). Every member reads them; changes go through
 * functions of the database, which check them against the same rules as an expense.
 */

type Client = SupabaseClient<Database>;

/** Mirrors recurring_expenses_pause_reason_known. */
export const PAUSE_REASONS = ["paused", "member_gone", "plan_archived", "failed"] as const;
export type PauseReason = (typeof PAUSE_REASONS)[number];

/** Mirrors the most that create_expense() lets a Plan have. */
export const MAX_RECURRING = 20;

const text = z.string();

const recurringSchema = z.pipe(
  z.object({
    id: text,
    description: text,
    amount_minor: z.int(),
    category: z.enum(CATEGORY_IDS),
    notes: z.nullable(text),
    split_method: z.enum(SPLIT_METHODS),
    // What the browser sent when it was made: the same as create_expense() receives.
    payers: z.array(z.object({ member_id: text, amount_minor: z.int() })),
    split: z.array(z.object({ member_id: text, value: z.int() })),
    items: z.nullable(
      z.array(
        z.object({
          kind: z.optional(text),
          name: text,
          amount_minor: z.int(),
          member_ids: z.array(text),
        }),
      ),
    ),
    frequency: z.enum(FREQUENCIES),
    anchor_on: text,
    next_on: text,
    paused_at: z.nullable(text),
    pause_reason: z.nullable(z.enum(PAUSE_REASONS)),
    created_by_member_id: text,
    version: z.int(),
    created_at: text,
  }),
  z.transform((row) => ({
    id: row.id,
    description: row.description,
    amountMinor: row.amount_minor,
    category: row.category,
    notes: row.notes,
    method: row.split_method,
    payers: row.payers.map(({ member_id, amount_minor }) => ({
      memberId: member_id,
      amountMinor: amount_minor,
    })),
    /** 1 in equal parts, minor units, hundredths of a percent or shares, as it was typed. */
    split: row.split.map(({ member_id, value }) => ({ memberId: member_id, value })),
    /** `items` and `extras`. */
    ...readLines(row.items ?? []),
    frequency: row.frequency,
    /** The day that sets the others: the day of the week, or of the month. */
    anchorOn: row.anchor_on,
    /** The next day it is written down, while it is not paused. */
    nextOn: row.next_on,
    pausedAt: row.paused_at,
    pauseReason: row.pause_reason,
    authorId: row.created_by_member_id,
    version: row.version,
    createdAt: row.created_at,
  })),
);

export type Recurring = z.infer<typeof recurringSchema>;

const COLUMNS =
  "id, description, amount_minor, category, notes, split_method, payers, split, items, frequency, " +
  "anchor_on, next_on, paused_at, pause_reason, created_by_member_id, version, created_at";

/** Every recurring expense of a Plan, the first one made first. */
export async function loadRecurring(client: Client, planId: string): Promise<Recurring[]> {
  const rows = await answer(
    client
      .from("recurring_expenses")
      .select(COLUMNS)
      .eq("plan_id", planId)
      .order("created_at")
      .order("id"),
  );
  return z.array(recurringSchema).parse(rows);
}

/**
 * The same, as an expense on its next day, for the form of an expense to change it. The parts of each
 * person are worked out only when it is written down: here there are the values that were typed.
 */
export function asExpense(recurring: Recurring): Expense {
  const { method, split, items, extras } = recurring;
  const people =
    method === "items"
      ? [...new Set(items.flatMap(({ memberIds }) => memberIds))].map((memberId) => ({
          memberId,
          value: 1,
        }))
      : split;
  return {
    id: recurring.id,
    description: recurring.description,
    amountMinor: recurring.amountMinor,
    spentOn: recurring.nextOn,
    category: recurring.category,
    notes: recurring.notes,
    method,
    receiptPath: null,
    authorId: recurring.authorId,
    version: recurring.version,
    createdAt: recurring.createdAt,
    deletedAt: null,
    deletedById: null,
    recurringId: recurring.id,
    payers: recurring.payers,
    split: people.map(({ memberId, value }) => ({
      memberId,
      amountMinor: method === "exact" ? value : 0,
      weight: method === "exact" || method === "items" ? null : value,
    })),
    items,
    extras,
  };
}

/** Who may change it: whoever made it, or an admin, while the Plan is active. */
export const canChangeRecurring = (
  { me, isReadOnly }: { me: { id: string; role: "admin" | "member" }; isReadOnly: boolean },
  { authorId }: Pick<Recurring, "authorId">,
): boolean => !isReadOnly && (authorId === me.id || me.role === "admin");

const PAUSED_BECAUSE: Readonly<Record<PauseReason, string>> = {
  paused: "En pausa",
  member_gone: "En pausa: alguien que paga o participa ya no está en el Plan",
  plan_archived: "En pausa: el Plan está archivado",
  failed: "En pausa: no se pudo anotar",
};

/** "Cada mes · toca el 21 de enero", or why it is paused. */
export function describeRecurring({ frequency, nextOn, pauseReason }: Recurring): string {
  if (pauseReason) return PAUSED_BECAUSE[pauseReason];
  return `${FREQUENCY_NAMES[frequency]} · toca ${nameDayInside(nextOn)}`;
}

// ── Changes ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Changes the ones still to come. `details.spentOn` is the next time it is due, which becomes the day
 * that sets the others. Refuses if somebody else changed it after that version.
 */
export async function updateRecurring(
  client: Client,
  planId: string,
  { id, version }: Pick<Recurring, "id" | "version">,
  details: ExpenseDetails,
  frequency: Frequency,
) {
  await answer(
    client.rpc("update_recurring_expense", {
      plan_id: planId,
      recurring_id: id,
      version,
      ...partArguments(details),
      frequency,
      next_on: details.spentOn,
    }),
  );
}

export async function pauseRecurring(client: Client, planId: string, recurringId: string) {
  await answer(
    client.rpc("pause_recurring_expense", { plan_id: planId, recurring_id: recurringId }),
  );
}

/** The ones it missed while paused are not written down: the next one is the first after today. */
export async function resumeRecurring(client: Client, planId: string, recurringId: string) {
  await answer(
    client.rpc("resume_recurring_expense", { plan_id: planId, recurring_id: recurringId }),
  );
}

/** It stops repeating. The expenses already written down stay. */
export async function deleteRecurring(client: Client, planId: string, recurringId: string) {
  await answer(
    client.rpc("delete_recurring_expense", { plan_id: planId, recurring_id: recurringId }),
  );
}
