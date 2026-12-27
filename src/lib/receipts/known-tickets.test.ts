import { describe, expect, it } from "vitest";
import type { Expense } from "@/lib/expenses/expenses";
import { recentTickets, similarExpense } from "./known-tickets";

const expense = (id: string, changes: Partial<Expense> = {}): Expense => ({
  id,
  description: id,
  amountMinor: 22_000,
  spentOn: "2026-12-18",
  category: "food",
  notes: null,
  method: "equal",
  receiptPath: `plan/${id}.jpg`,
  authorId: "ana",
  version: 1,
  createdAt: "2026-12-27T10:00:00Z",
  deletedAt: null,
  deletedById: null,
  recurringId: null,
  payers: [],
  split: [],
  items: [],
  extras: {},
  ...changes,
});
const idsOf = (expenses: readonly Expense[]) => expenses.map(({ id }) => id);

describe("recentTickets", () => {
  const now = new Date("2026-12-27T12:00:00Z");

  it("are the last three with a photo, the latest first", () => {
    const expenses = [
      expense("a", { createdAt: "2026-12-26T08:00:00Z" }),
      expense("b", { createdAt: "2026-12-27T11:00:00Z" }),
      expense("no photo", { receiptPath: null }),
      expense("c", { createdAt: "2026-12-25T13:00:00Z" }),
      expense("d", { createdAt: "2026-12-27T09:00:00Z" }),
    ];
    expect(idsOf(recentTickets(expenses, now))).toEqual(["b", "d", "a"]);
  });

  it("leave out what is older than two days", () => {
    const old = expense("old", { createdAt: "2026-12-25T11:59:00Z" });
    expect(recentTickets([old], now)).toEqual([]);
  });
});

describe("similarExpense", () => {
  const ticket = { amountMinor: 22_000, spentOn: "2026-12-18" };

  it("costs the same and is of those days", () => {
    const expenses = [
      expense("another day", { spentOn: "2026-12-21" }),
      expense("another amount", { amountMinor: 22_001 }),
      expense("two days later", { spentOn: "2026-12-20" }),
      expense("the day before", { spentOn: "2026-12-17", receiptPath: null }),
    ];
    expect(similarExpense(expenses, ticket)?.id).toBe("the day before");
    expect(similarExpense(expenses.slice(0, 3), ticket)?.id).toBe("two days later");
    expect(similarExpense(expenses.slice(0, 2), ticket)).toBeNull();
  });

  it("is nothing without an amount or without a day", () => {
    expect(similarExpense([expense("a")], { ...ticket, amountMinor: null })).toBeNull();
    expect(similarExpense([expense("a")], { ...ticket, spentOn: "" })).toBeNull();
  });
});
