import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { draftOf, readDraft } from "@/lib/expenses/draft";
import type { ExpenseDetails } from "@/lib/expenses/expenses";
import type { Database } from "@/lib/supabase/database.types";
import {
  MAX_RECURRING,
  PAUSE_REASONS,
  asExpense,
  canChangeRecurring,
  deleteRecurring,
  describeRecurring,
  loadRecurring,
  pauseRecurring,
  resumeRecurring,
  updateRecurring,
  type Recurring,
} from "./recurring";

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

const row = (changes: object = {}) => ({
  id: "renta",
  description: "Renta",
  amount_minor: 900_000,
  category: "rent",
  notes: null,
  split_method: "equal",
  payers: [{ member_id: "ana", amount_minor: 900_000 }],
  split: [
    { member_id: "ana", value: 1 },
    { member_id: "luis", value: 1 },
  ],
  items: null,
  frequency: "monthly",
  anchor_on: "2026-12-21",
  next_on: "2027-01-21",
  paused_at: null,
  pause_reason: null,
  created_by_member_id: "ana",
  version: 1,
  created_at: "2026-12-21T20:00:00Z",
  ...changes,
});

async function loaded(changes: object = {}): Promise<Recurring> {
  const { client } = fakeSupabase({ data: [row(changes)], error: null });
  const [recurring] = await loadRecurring(client, "depa");
  if (!recurring) throw new Error("nothing loaded");
  return recurring;
}

describe("loadRecurring", () => {
  it("brings each one with how it is split and when it is due", async () => {
    const { client, calls } = fakeSupabase({ data: [row()], error: null });
    expect(await loadRecurring(client, "depa")).toEqual([
      {
        id: "renta",
        description: "Renta",
        amountMinor: 900_000,
        category: "rent",
        notes: null,
        method: "equal",
        payers: [{ memberId: "ana", amountMinor: 900_000 }],
        split: [
          { memberId: "ana", value: 1 },
          { memberId: "luis", value: 1 },
        ],
        items: [],
        extras: {},
        frequency: "monthly",
        anchorOn: "2026-12-21",
        nextOn: "2027-01-21",
        pausedAt: null,
        pauseReason: null,
        authorId: "ana",
        version: 1,
        createdAt: "2026-12-21T20:00:00Z",
      },
    ]);
    expect(calls).toContainEqual(["eq", "plan_id", "depa"]);
  });

  it("does not trust an answer with another shape", async () => {
    const { client } = fakeSupabase({ data: [row({ frequency: "daily" })], error: null });
    await expect(loadRecurring(client, "depa")).rejects.toThrow();
  });
});

describe("asExpense", () => {
  const people = ["ana", "luis", "sofia"];
  /** What the form would save again, untouched. */
  const saveAgain = (recurring: Recurring) =>
    readDraft(draftOf(asExpense(recurring), "MXN"), people, "MXN", "2028-01-01").details;

  it("is on its next day, without a photo", async () => {
    expect(asExpense(await loaded())).toMatchObject({
      spentOn: "2027-01-21",
      receiptPath: null,
      recurringId: "renta",
    });
  });

  it.each([
    [
      "equal",
      [
        { member_id: "ana", value: 1 },
        { member_id: "luis", value: 1 },
      ],
    ],
    [
      "exact",
      [
        { member_id: "ana", value: 600_000 },
        { member_id: "luis", value: 300_000 },
      ],
    ],
    [
      "percent",
      [
        { member_id: "ana", value: 7_000 },
        { member_id: "luis", value: 3_000 },
      ],
    ],
    [
      "shares",
      [
        { member_id: "ana", value: 2 },
        { member_id: "luis", value: 1 },
      ],
    ],
  ])("comes back to the form as it was typed, split %s", async (method, split) => {
    const recurring = await loaded({ split_method: method, split });
    expect(saveAgain(recurring)).toMatchObject({
      description: "Renta",
      amountMinor: 900_000,
      spentOn: "2027-01-21",
      method,
      payers: [{ memberId: "ana", amountMinor: 900_000 }],
      split: split.map(({ member_id, value }) => ({ memberId: member_id, value })),
    });
  });

  it("keeps its items, and who had them", async () => {
    const items = [
      { name: "Luz", amount_minor: 500_000, member_ids: ["ana", "luis"] },
      { name: "Agua", amount_minor: 400_000, member_ids: ["sofia"] },
      { kind: "tax", name: "Impuestos", amount_minor: 50_000, member_ids: [] },
    ];
    const recurring = await loaded({ split_method: "items", split: [], items });
    expect(asExpense(recurring).split.map(({ memberId }) => memberId)).toEqual([
      "ana",
      "luis",
      "sofia",
    ]);
    expect(saveAgain(recurring)).toMatchObject({
      method: "items",
      split: [],
      items: [
        { name: "Luz", amountMinor: 500_000, memberIds: ["ana", "luis"] },
        { name: "Agua", amountMinor: 400_000, memberIds: ["sofia"] },
      ],
      extras: { tax: 50_000 },
    });
  });
});

describe("who may change it", () => {
  const plan = (id: string, role: "admin" | "member", isReadOnly = false) => ({
    me: { id, role },
    isReadOnly,
  });

  it("is whoever made it, or an admin, while the Plan is active", () => {
    expect(canChangeRecurring(plan("ana", "member"), { authorId: "ana" })).toBe(true);
    expect(canChangeRecurring(plan("luis", "member"), { authorId: "ana" })).toBe(false);
    expect(canChangeRecurring(plan("luis", "admin"), { authorId: "ana" })).toBe(true);
    expect(canChangeRecurring(plan("ana", "admin", true), { authorId: "ana" })).toBe(false);
  });
});

describe("describeRecurring", () => {
  it("says how often and when it is due", async () => {
    expect(describeRecurring(await loaded({ next_on: "2027-01-21" }))).toBe(
      "Cada mes · toca el 21 de enero de 2027",
    );
  });

  it("says why it is paused", async () => {
    const paused = (reason: string) =>
      loaded({ paused_at: "2026-12-22T12:00:00Z", pause_reason: reason }).then(describeRecurring);
    expect(await paused("paused")).toBe("En pausa");
    expect(await paused("member_gone")).toBe(
      "En pausa: alguien que paga o participa ya no está en el Plan",
    );
    expect(await paused("plan_archived")).toBe("En pausa: el Plan está archivado");
    expect(await paused("failed")).toBe("En pausa: no se pudo anotar");
  });
});

describe("the changes", () => {
  const details: ExpenseDetails = {
    description: "Renta",
    amountMinor: 950_000,
    spentOn: "2027-02-01",
    category: "rent",
    notes: "Con mantenimiento",
    method: "equal",
    payers: [{ memberId: "ana", amountMinor: 950_000 }],
    split: [{ memberId: "luis", value: 1 }],
    items: [],
    extras: {},
    receiptPath: null,
  };

  it("send what was typed, the next day and how often", async () => {
    const { client, calls } = fakeSupabase();
    await updateRecurring(client, "depa", { id: "renta", version: 4 }, details, "fortnightly");
    expect(calls).toEqual([
      [
        "rpc",
        "update_recurring_expense",
        {
          plan_id: "depa",
          recurring_id: "renta",
          version: 4,
          description: "Renta",
          amount_minor: 950_000,
          category: "rent",
          notes: "Con mantenimiento",
          split_method: "equal",
          payers: [{ member_id: "ana", amount_minor: 950_000 }],
          split: [{ member_id: "luis", value: 1 }],
          frequency: "fortnightly",
          next_on: "2027-02-01",
        },
      ],
    ]);
  });

  it("pause, resume and delete by id", async () => {
    const { client, calls } = fakeSupabase();
    await pauseRecurring(client, "depa", "renta");
    await resumeRecurring(client, "depa", "renta");
    await deleteRecurring(client, "depa", "renta");
    const sent = { plan_id: "depa", recurring_id: "renta" };
    expect(calls).toEqual([
      ["rpc", "pause_recurring_expense", sent],
      ["rpc", "resume_recurring_expense", sent],
      ["rpc", "delete_recurring_expense", sent],
    ]);
  });

  it("throw what the database refuses", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "recurring_changed" } });
    await expect(pauseRecurring(client, "depa", "renta")).rejects.toMatchObject({
      message: "recurring_changed",
    });
  });
});

it("has the same limits as the database", () => {
  const migration = readFileSync("supabase/migrations/20261223100000_recurring.sql", "utf8");
  expect(migration).toContain(
    `>= ${MAX_RECURRING} then\n      raise exception 'too_many_recurring'`,
  );
  expect(migration).toContain(
    `pause_reason in (${PAUSE_REASONS.map((reason) => `'${reason}'`).join(", ")})`,
  );
});
