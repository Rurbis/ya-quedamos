import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loadActivity } from "@/lib/activity/activity";
import type { Database } from "@/lib/supabase/database.types";
import { MAX_ITEMS, MAX_ITEM_NAME_LENGTH } from "./items";
import {
  MAX_AMOUNT_MINOR,
  MAX_DESCRIPTION_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_SHARES,
  SPLIT_METHODS,
  createExpense,
  deleteExpense,
  findSameTicket,
  loadAllExpenses,
  loadExpenses,
  loadTrash,
  restoreExpense,
  updateExpense,
  type ExpenseDetails,
} from "./expenses";

type Reply = { data: unknown; error: { message: string } | null };

/** Stands in for Supabase: every question gets the same reply, and each step of it is remembered. */
function fakeSupabase(reply: Reply = { data: null, error: null }) {
  const calls: unknown[][] = [];
  const query: object = new Proxy(
    {},
    {
      get: (_, method) =>
        method === "then"
          ? (resolve: (value: Reply) => void) => resolve(reply)
          : (...call: unknown[]) => {
              calls.push([method, ...call]);
              return query;
            },
    },
  );
  return { client: query as SupabaseClient<Database>, calls };
}

const row = (id: string, changes: object = {}) => ({
  id,
  description: "Tacos",
  amount_minor: 10_000,
  spent_on: "2026-12-19",
  category: "food",
  notes: null,
  split_method: "equal",
  receipt_path: null,
  created_by_member_id: "ana",
  version: 1,
  created_at: "2026-12-19T20:00:00Z",
  deleted_at: null,
  deleted_by_member_id: null,
  recurring_id: null,
  expense_payers: [{ member_id: "ana", amount_minor: 10_000 }],
  expense_splits: [{ member_id: "luis", amount_minor: 10_000, weight: 1 }],
  expense_items: [],
  ...changes,
});

describe("loadExpenses", () => {
  it("brings each expense with who paid and how it is split", async () => {
    const { client, calls } = fakeSupabase({ data: [row("e1")], error: null });
    expect(await loadExpenses(client, "playa", 60)).toEqual({
      hasMore: false,
      expenses: [
        {
          id: "e1",
          description: "Tacos",
          amountMinor: 10_000,
          spentOn: "2026-12-19",
          category: "food",
          notes: null,
          method: "equal",
          receiptPath: null,
          authorId: "ana",
          version: 1,
          createdAt: "2026-12-19T20:00:00Z",
          deletedAt: null,
          deletedById: null,
          recurringId: null,
          payers: [{ memberId: "ana", amountMinor: 10_000 }],
          split: [{ memberId: "luis", amountMinor: 10_000, weight: 1 }],
          items: [],
          extras: {},
        },
      ],
    });
    expect(calls).toContainEqual(["eq", "plan_id", "playa"]);
    expect(calls).toContainEqual(["is", "deleted_at", null]);
  });

  it("brings what was bought in the order of the ticket", async () => {
    const item = (position: number, name: string, ...members: string[]) => ({
      position,
      kind: "item",
      name,
      amount_minor: position * 100,
      expense_item_members: members.map((member_id) => ({ member_id })),
    });
    const { client } = fakeSupabase({
      data: [
        row("e1", {
          split_method: "items",
          receipt_path: "playa/1.jpg",
          expense_items: [
            { ...item(3, "Descuento"), kind: "discount" },
            item(2, "Agua", "ana", "luis"),
            item(1, "Tacos", "ana"),
          ],
        }),
      ],
      error: null,
    });
    const { expenses } = await loadExpenses(client, "playa", 60);
    expect(expenses[0]).toMatchObject({
      method: "items",
      receiptPath: "playa/1.jpg",
      items: [
        { name: "Tacos", amountMinor: 100, memberIds: ["ana"] },
        { name: "Agua", amountMinor: 200, memberIds: ["ana", "luis"] },
      ],
      extras: { discount: 300 },
    });
  });

  it("asks for one more than it shows, to know whether there are more", async () => {
    const { client, calls } = fakeSupabase({
      data: [row("e1"), row("e2"), row("e3")],
      error: null,
    });
    const { expenses, hasMore } = await loadExpenses(client, "playa", 2);
    expect(calls).toContainEqual(["limit", 3]);
    expect(expenses.map(({ id }) => id)).toEqual(["e1", "e2"]);
    expect(hasMore).toBe(true);
  });

  it("does not trust an answer with another shape", async () => {
    for (const wrong of [{ amount_minor: 0.5 }, { category: "casino" }, { split_method: "luck" }]) {
      const { client } = fakeSupabase({ data: [row("e1", wrong)], error: null });
      await expect(loadExpenses(client, "playa", 60)).rejects.toThrow();
    }
  });

  it("passes on what went wrong", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "Failed to fetch" } });
    await expect(loadExpenses(client, "playa", 60)).rejects.toMatchObject({
      message: "Failed to fetch",
    });
  });
});

describe("loadAllExpenses", () => {
  it("brings every expense that is not in the trash, by pages", async () => {
    const { client, calls } = fakeSupabase({ data: [row("e1"), row("e2")], error: null });
    const expenses = await loadAllExpenses(client, "playa");
    expect(expenses.map(({ id }) => id)).toEqual(["e1", "e2"]);
    expect(calls).toContainEqual(["eq", "plan_id", "playa"]);
    expect(calls).toContainEqual(["is", "deleted_at", null]);
    expect(calls).toContainEqual(["range", 0, 999]);
  });

  it("does not trust an answer with another shape", async () => {
    const { client } = fakeSupabase({ data: [row("e1", { amount_minor: "10" })], error: null });
    await expect(loadAllExpenses(client, "playa")).rejects.toThrow();
  });
});

describe("findSameTicket", () => {
  it("brings the expense that already has that photo, if there is one", async () => {
    const photo = { receipt_path: "playa/one.jpg" };
    const { client, calls } = fakeSupabase({ data: [row("a", photo)], error: null });
    expect(await findSameTicket(client, "playa", "0f")).toMatchObject({
      id: "a",
      receiptPath: "playa/one.jpg",
    });
    expect(calls[0]).toEqual(["rpc", "find_same_ticket", { plan_id: "playa", mark: "0f" }]);

    const none = fakeSupabase({ data: [], error: null });
    expect(await findSameTicket(none.client, "playa", "0f")).toBeNull();
  });
});

describe("loadTrash", () => {
  it("only brings what was deleted", async () => {
    const deleted = row("e1", {
      deleted_at: "2026-12-19T21:00:00Z",
      deleted_by_member_id: "luis",
    });
    const { client, calls } = fakeSupabase({ data: [deleted], error: null });
    const [expense] = await loadTrash(client, "playa");
    expect(expense).toMatchObject({ deletedAt: "2026-12-19T21:00:00Z", deletedById: "luis" });
    expect(calls).toContainEqual(["not", "deleted_at", "is", null]);
  });
});

describe("loadActivity", () => {
  it("brings the latest lines first", async () => {
    const line = (id: number) => ({
      id,
      actor_member_id: "ana",
      action: "plan.created",
      entity_id: "playa",
      changes: {},
      created_at: "2026-12-19T20:00:00Z",
    });
    const { client, calls } = fakeSupabase({ data: [line(2), line(1)], error: null });
    expect(await loadActivity(client, "playa", 1)).toEqual({
      hasMore: true,
      entries: [
        {
          id: 2,
          actorId: "ana",
          action: "plan.created",
          entityId: "playa",
          changes: {},
          createdAt: "2026-12-19T20:00:00Z",
        },
      ],
    });
    expect(calls).toContainEqual(["order", "id", { ascending: false }]);
  });
});

describe("the changes", () => {
  const details: ExpenseDetails = {
    description: "Tacos",
    amountMinor: 10_000,
    spentOn: "2026-12-19",
    category: "food",
    notes: null,
    method: "shares",
    payers: [{ memberId: "ana", amountMinor: 10_000 }],
    split: [{ memberId: "luis", value: 2 }],
    items: [],
    extras: {},
    receiptPath: null,
  };
  const sent = {
    description: "Tacos",
    amount_minor: 10_000,
    spent_on: "2026-12-19",
    category: "food",
    split_method: "shares",
    payers: [{ member_id: "ana", amount_minor: 10_000 }],
    split: [{ member_id: "luis", value: 2 }],
  };

  it("send what the person wrote, never the parts", async () => {
    const { client, calls } = fakeSupabase();
    await createExpense(client, "playa", "e1", details);
    await updateExpense(client, "playa", { id: "e1", version: 3 }, { ...details, notes: "Rica" });
    expect(calls).toEqual([
      ["rpc", "create_expense", { plan_id: "playa", expense_id: "e1", ...sent }],
      [
        "rpc",
        "update_expense",
        { plan_id: "playa", expense_id: "e1", version: 3, ...sent, notes: "Rica" },
      ],
    ]);
  });

  it("send the items and the photo only when there are any", async () => {
    const { client, calls } = fakeSupabase();
    await createExpense(client, "playa", "e1", {
      ...details,
      method: "items",
      split: [],
      items: [{ name: "Tacos", amountMinor: 9_000, memberIds: ["ana", "luis"] }],
      extras: { discount: 500, tip: 1_500 },
      receiptPath: "playa/1.jpg",
    });
    expect(calls[0]?.[2]).toEqual({
      plan_id: "playa",
      expense_id: "e1",
      ...sent,
      split_method: "items",
      split: [],
      items: [
        { name: "Tacos", amount_minor: 9_000, member_ids: ["ana", "luis"] },
        { kind: "discount", name: "Descuento", amount_minor: 500, member_ids: [] },
        { kind: "tip", name: "Propina", amount_minor: 1_500, member_ids: [] },
      ],
      receipt_path: "playa/1.jpg",
    });
  });

  it("delete and restore by id", async () => {
    const { client, calls } = fakeSupabase();
    await deleteExpense(client, "playa", "e1");
    await restoreExpense(client, "playa", "e1");
    expect(calls).toEqual([
      ["rpc", "delete_expense", { plan_id: "playa", expense_id: "e1" }],
      ["rpc", "restore_expense", { plan_id: "playa", expense_id: "e1" }],
    ]);
  });

  it("throw what the database refuses", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "expense_changed" } });
    await expect(
      updateExpense(client, "playa", { id: "e1", version: 1 }, details),
    ).rejects.toMatchObject({ message: "expense_changed" });
  });
});

it("has the same limits as the database", () => {
  const migration = readFileSync("supabase/migrations/20261220100000_ledger.sql", "utf8");
  expect(migration).toContain(`amount_minor between 1 and ${MAX_AMOUNT_MINOR}`);
  expect(migration).toContain(`is_clean_line(description, ${MAX_DESCRIPTION_LENGTH})`);
  expect(migration).toContain(`char_length(notes) between 1 and ${MAX_NOTE_LENGTH}`);
  expect(migration).toContain(`'shares' and part.value > ${MAX_SHARES}`);

  const receipts = readFileSync("supabase/migrations/20261222100000_receipts.sql", "utf8");
  expect(receipts).toContain(`is_clean_line(name, ${MAX_ITEM_NAME_LENGTH})`);
  expect(receipts).toContain(`not between 1 and ${MAX_ITEMS}`);
  expect(receipts).toContain(`in (${SPLIT_METHODS.map((method) => `'${method}'`).join(", ")})`);
});
