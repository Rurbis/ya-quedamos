import { describe, expect, it } from "vitest";
import { buildFakePlan } from "./fake-plan";

describe("buildFakePlan (spike data)", () => {
  it("builds the requested number of expenses", () => {
    expect(buildFakePlan(100).expenses).toHaveLength(100);
  });

  it("is the same on every call, so every request does the same work", () => {
    expect(buildFakePlan(100)).toEqual(buildFakePlan(100));
  });

  it("splits every expense exactly among the members", () => {
    for (const expense of buildFakePlan(100).expenses) {
      const sum = expense.sharesMinor.reduce((acc, share) => acc + share, 0);
      expect(sum).toBe(expense.amountMinor);
    }
  });

  it("balances add up to zero", () => {
    const { balances } = buildFakePlan(100);
    expect(balances.reduce((acc, b) => acc + b.netMinor, 0)).toBe(0);
  });

  it("total matches the sum of the expenses", () => {
    const plan = buildFakePlan(100);
    expect(plan.totalMinor).toBe(plan.expenses.reduce((acc, e) => acc + e.amountMinor, 0));
  });
});
