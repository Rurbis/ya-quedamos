import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { settleUp, type Balance } from "./settle-up";

const people = (...amounts: number[]): Balance[] =>
  amounts.map((balanceMinor, index) => ({ id: `p${index + 1}`, balanceMinor }));

describe("settleUp", () => {
  it("has nothing to pay when everybody is even", () => {
    expect(settleUp([])).toEqual([]);
    expect(settleUp(people(0, 0, 0))).toEqual([]);
  });

  it("makes whoever owes the most pay whoever is owed the most", () => {
    expect(settleUp(people(500, -300, -200, 100, -100))).toEqual([
      { from: "p2", to: "p1", amountMinor: 300 },
      { from: "p3", to: "p1", amountMinor: 200 },
      { from: "p5", to: "p4", amountMinor: 100 },
    ]);
  });

  it("follows the order given when there is a tie", () => {
    expect(settleUp(people(-100, -100, 200))).toEqual([
      { from: "p1", to: "p3", amountMinor: 100 },
      { from: "p2", to: "p3", amountMinor: 100 },
    ]);
  });

  it("refuses balances that do not add up", () => {
    expect(() => settleUp(people(100, -99))).toThrow(RangeError);
  });

  it("leaves everybody at zero with n − 1 payments at most, whatever the balances", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -100_000_000, max: 100_000_000 }), { maxLength: 49 }),
        (amounts) => {
          const balances = people(...amounts, 0 - amounts.reduce((sum, value) => sum + value, 0));
          const left = new Map(balances.map(({ id, balanceMinor }) => [id, balanceMinor]));
          const transfers = settleUp(balances);
          for (const { from, to, amountMinor } of transfers) {
            expect(amountMinor).toBeGreaterThan(0);
            left.set(from, (left.get(from) ?? NaN) + amountMinor);
            left.set(to, (left.get(to) ?? NaN) - amountMinor);
          }
          expect([...left.values()].every((value) => value === 0)).toBe(true);
          expect(transfers.length).toBeLessThanOrEqual(balances.length - 1);
        },
      ),
    );
  });
});
