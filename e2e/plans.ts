import { randomUUID } from "node:crypto";
import { toDay } from "../src/lib/dates/format-date";
import type { Device } from "./accounts";

/** Plans for the tests, made with the same functions of the database that the app calls. */

/** Throws what the database refused. */
export async function callDatabase<T>(
  request: PromiseLike<{ data: T; error: null } | { data: null; error: { message: string } }>,
): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}

type Details = { name?: string; emoji?: string; currency?: string };

export async function newPlan(
  { client }: Device,
  { name = "Viaje a la playa", emoji = "🏖️", currency = "MXN" }: Details = {},
): Promise<string> {
  return callDatabase(client.rpc("create_plan", { name, emoji, currency }));
}

/** Deletes a Plan the way the app does it: it stays in the trash. */
export const trashPlan = ({ client }: Device, planId: string) =>
  callDatabase(client.rpc("delete_plan", { plan_id: planId }));

/** The token of a new link to join a Plan. */
export const newInvite = ({ client }: Device, planId: string): Promise<string> =>
  callDatabase(client.rpc("create_invite", { plan_id: planId, days: 7 }));

/** Lets somebody with an account into the Plan of an admin. */
export async function joinPlan(admin: Device, person: Device, planId: string): Promise<void> {
  await callDatabase(
    person.client.rpc("request_to_join", { token: await newInvite(admin, planId) }),
  );
  const [plan] = await callDatabase(admin.client.rpc("my_plans", { only_plan: planId }));
  for (const { id } of plan?.join_requests as { id: string }[]) {
    await callDatabase(
      admin.client.rpc("approve_join_request", { plan_id: planId, request_id: id }),
    );
  }
}

/** The ids of who is in the Plan, in order of arrival. */
export async function memberIds({ client }: Device, planId: string): Promise<string[]> {
  const [plan] = await callDatabase(client.rpc("my_plans", { only_plan: planId }));
  return (plan?.members as { id: string; status: string }[])
    .filter(({ status }) => status === "active")
    .map(({ id }) => id);
}

/** The date of some days ago, as the app writes it. */
export function daysAgo(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return toDay(day);
}

type ExpenseDetails = {
  description?: string;
  amountMinor?: number;
  category?: string;
  spentOn?: string;
  notes?: string;
  /** Who paid, by their place in the Plan. The first member pays everything unless it says otherwise. */
  paidBy?: Record<number, number>;
  method?: string;
  /** What each member counts for, by their place in the Plan. Everybody counts 1 by default. */
  split?: number[];
  /** weekly, fortnightly or monthly: then it is the first of a recurring expense. */
  repeats?: string;
};

/** Adds an expense and returns its id. */
export async function newExpense(
  person: Device,
  planId: string,
  {
    description = "Tacos",
    amountMinor = 30_000,
    category = "food",
    spentOn = daysAgo(0),
    notes,
    paidBy = { 0: amountMinor },
    method = "equal",
    split,
    repeats,
  }: ExpenseDetails = {},
): Promise<string> {
  const ids = await memberIds(person, planId);
  const id = randomUUID();
  await callDatabase(
    person.client.rpc("create_expense", {
      plan_id: planId,
      expense_id: id,
      description,
      amount_minor: amountMinor,
      spent_on: spentOn,
      category,
      split_method: method,
      payers: Object.entries(paidBy).map(([place, amount]) => ({
        member_id: ids[Number(place)],
        amount_minor: amount,
      })),
      split: ids
        .map((member_id, place) => ({ member_id, value: split ? (split[place] ?? 0) : 1 }))
        .filter(({ value }) => value > 0),
      notes,
      repeats,
    }),
  );
  return id;
}

/** Writes down a payment between two members, by their place in the Plan. Returns its id. */
export async function newSettlement(
  person: Device,
  planId: string,
  { from, to, amountMinor }: { from: number; to: number; amountMinor: number },
): Promise<string> {
  const ids = await memberIds(person, planId);
  const id = randomUUID();
  await callDatabase(
    person.client.rpc("record_settlement", {
      plan_id: planId,
      settlement_id: id,
      from_member_id: ids[from] ?? "",
      to_member_id: ids[to] ?? "",
      amount_minor: amountMinor,
    }),
  );
  return id;
}

/** A Plan with somebody without an account, where one expense was shared and then paid back. */
export async function newSettledPlan(person: Device, details?: Details): Promise<string> {
  const id = await newPlan(person, details);
  await callDatabase(person.client.rpc("add_pending_member", { plan_id: id, name: "Beto" }));
  await newExpense(person, id);
  await newSettlement(person, id, { from: 1, to: 0, amountMinor: 15_000 });
  return id;
}

/** How everybody stands, in order of arrival. */
export async function readBalances({ client }: Device, planId: string): Promise<number[]> {
  const [plan] = await callDatabase(client.rpc("my_plans", { only_plan: planId }));
  return (plan?.members as { balance_minor: number }[]).map(({ balance_minor }) => balance_minor);
}

/** What the database keeps, the first one written down first. The parts go in order of arrival. */
export async function readExpenses(person: Device, planId: string) {
  const ids = await memberIds(person, planId);
  const rows = await callDatabase(
    person.client
      .from("expenses")
      .select(
        "description, amount_minor, category, spent_on, notes, split_method, expense_splits(member_id, amount_minor)",
      )
      .eq("plan_id", planId)
      .is("deleted_at", null)
      .order("created_at"),
  );
  return rows.map(({ expense_splits, ...expense }) => ({
    ...expense,
    parts: expense_splits
      .toSorted((a, b) => ids.indexOf(a.member_id) - ids.indexOf(b.member_id))
      .map(({ amount_minor }) => amount_minor),
  }));
}
