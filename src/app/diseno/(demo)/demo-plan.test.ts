import { describe, expect, it } from "vitest";
import {
  INITIAL_PLAN,
  addExpense,
  confirmLuisPayment,
  debtors,
  memberStatuses,
  owedToYou,
  receivePayment,
} from "./demo-plan";

describe("the sample Plan", () => {
  it("adds up: the expenses explain exactly what the friends owe you", () => {
    const fromExpenses = INITIAL_PLAN.expenses.reduce(
      (total, { yourShareMinor }) => total + yourShareMinor,
      0,
    );
    expect(owedToYou(INITIAL_PLAN)).toBe(125_000);
    expect(fromExpenses).toBe(125_000);
  });

  it("starts with three of six members already even", () => {
    expect(memberStatuses(INITIAL_PLAN).filter(({ settled }) => settled)).toHaveLength(3);
  });

  it("splits a new expense without losing a centavo", () => {
    const plan = addExpense(INITIAL_PLAN, {
      title: "Café",
      category: "coffee",
      amountMinor: 10_000,
    });

    // 100.00 between six: four parts of 16.67 and two of 16.66. Yours is one of the small ones.
    expect(plan.debts).toEqual({
      luis: 49_667,
      sofia: 78_667,
      ana: 1_667,
      diego: 1_667,
      mariana: 1_666,
    });
    expect(plan.expenses[0]).toMatchObject({ title: "Café", yourShareMinor: 8_334 });
    expect(plan.freshId).toBe(plan.expenses[0]?.id);
    expect(owedToYou(plan)).toBe(125_000 + 8_334);
  });

  it("confirms Luis's payment once, keeping what he owes from later expenses", () => {
    const later = addExpense(INITIAL_PLAN, {
      title: "Café",
      category: "coffee",
      amountMinor: 6_000,
    });
    const confirmed = confirmLuisPayment(later);

    expect(confirmed.debts.luis).toBe(1_000);
    expect(confirmLuisPayment(confirmed)).toBe(confirmed);
  });

  it("is settled when every friend has paid", () => {
    const plan = receivePayment(receivePayment(INITIAL_PLAN, "luis"), "sofia");

    expect(owedToYou(plan)).toBe(0);
    expect(debtors(plan)).toEqual([]);
    expect(plan.luisPayment).toBe("none");
    expect(memberStatuses(plan).every(({ settled }) => settled)).toBe(true);
  });
});
