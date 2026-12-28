import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import type { Database } from "@/lib/supabase/database.types";
import {
  answerSettlement,
  cancelSettlement,
  loadAccount,
  loadAllSettlements,
  loadSettlements,
  recordSettlement,
} from "./settlements";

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

const row = (id: string) => ({
  id,
  from_member_id: "luis",
  to_member_id: "ana",
  amount_minor: 30_000,
  status: "confirmed",
  created_by_member_id: "luis",
  decided_by_member_id: "ana",
  created_at: "2026-12-19T20:00:00Z",
});

describe("loadAllSettlements", () => {
  it("brings every payment that was not cancelled, the oldest first, by pages", async () => {
    const { client, calls } = fakeSupabase({ data: [row("a")], error: null });
    const settlements = await loadAllSettlements(client, "plan");
    expect(settlements.map(({ id }) => id)).toEqual(["a"]);
    expect(calls).toContainEqual(["in", "status", ["pending", "confirmed", "rejected"]]);
    expect(calls).toContainEqual(["order", "created_at"]);
    expect(calls).toContainEqual(["range", 0, 999]);
  });
});

describe("loadSettlements", () => {
  it("brings the ones that were answered, and says whether there are more", async () => {
    const { client, calls } = fakeSupabase({ data: [row("a"), row("b")], error: null });
    const { settlements, hasMore } = await loadSettlements(client, "plan", 1);
    expect(settlements).toEqual([
      {
        id: "a",
        fromId: "luis",
        toId: "ana",
        amountMinor: 30_000,
        status: "confirmed",
        authorId: "luis",
        deciderId: "ana",
        createdAt: "2026-12-19T20:00:00Z",
      },
    ]);
    expect(hasMore).toBe(true);
    expect(calls).toContainEqual(["eq", "plan_id", "plan"]);
    expect(calls).toContainEqual(["in", "status", ["confirmed", "rejected"]]);
    expect(calls).toContainEqual(["limit", 2]);
  });
});

describe("loadAccount", () => {
  it("reads expenses and payments", async () => {
    const { client, calls } = fakeSupabase({
      data: [
        {
          kind: "settlement",
          id: "p",
          happened_on: "2026-12-19",
          happened_at: "2026-12-19T18:00:00Z",
          description: null,
          category: null,
          paid_minor: null,
          part_minor: null,
          other_member_id: "ana",
          net_minor: 300,
        },
        {
          kind: "expense",
          id: "e",
          happened_on: "2026-12-18",
          happened_at: "2026-12-19T18:00:00Z",
          description: "Tacos",
          category: "food",
          paid_minor: 0,
          part_minor: 300,
          other_member_id: null,
          net_minor: -300,
        },
      ],
      error: null,
    });
    expect(await loadAccount(client, "plan", "luis", 10)).toEqual({
      hasMore: false,
      lines: [
        {
          kind: "settlement",
          id: "p",
          day: "2026-12-19",
          at: "2026-12-19T18:00:00Z",
          otherId: "ana",
          netMinor: 300,
        },
        {
          kind: "expense",
          id: "e",
          day: "2026-12-18",
          at: "2026-12-19T18:00:00Z",
          description: "Tacos",
          category: "food",
          paidMinor: 0,
          partMinor: 300,
          netMinor: -300,
        },
      ],
    });
    expect(calls).toEqual([
      ["rpc", "member_account", { plan_id: "plan", member_id: "luis", max_lines: 11 }],
    ]);
  });
});

describe("changes", () => {
  it("records a payment and says whether it counts already", async () => {
    const payment = { id: "p", fromId: "luis", toId: "ana", amountMinor: 500 };
    const { client, calls } = fakeSupabase({ data: "confirmed", error: null });
    expect(await recordSettlement(client, "plan", payment)).toBe(true);
    expect(calls).toEqual([
      [
        "rpc",
        "record_settlement",
        {
          plan_id: "plan",
          settlement_id: "p",
          from_member_id: "luis",
          to_member_id: "ana",
          amount_minor: 500,
        },
      ],
    ]);
    const waiting = fakeSupabase({ data: "pending", error: null });
    expect(await recordSettlement(waiting.client, "plan", payment)).toBe(false);
  });

  it("answers and cancels", async () => {
    const { client, calls } = fakeSupabase();
    await answerSettlement(client, "plan", "p", false);
    await cancelSettlement(client, "plan", "p");
    expect(calls).toEqual([
      ["rpc", "answer_settlement", { plan_id: "plan", settlement_id: "p", arrived: false }],
      ["rpc", "cancel_settlement", { plan_id: "plan", settlement_id: "p" }],
    ]);
  });

  it("throws what the database refuses", async () => {
    const { client } = fakeSupabase({ data: null, error: { message: "not_your_settlement" } });
    await expect(answerSettlement(client, "plan", "p", true)).rejects.toMatchObject({
      message: "not_your_settlement",
    });
  });
});

it("has the same maximum as the database", () => {
  const migration = readFileSync("supabase/migrations/20261221100000_balances.sql", "utf8");
  expect(migration).toContain(`amount_minor between 1 and ${MAX_AMOUNT_MINOR}`);
});
