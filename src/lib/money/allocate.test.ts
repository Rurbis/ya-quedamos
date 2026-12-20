import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { allocate } from "./allocate";

describe("allocate", () => {
  // The same cases as private.allocate in supabase/tests/ledger.test.sql: the browser shows the parts
  // and the database saves them.
  it.each([
    [900, [1, 1, 1], [300, 300, 300]],
    [10_000, [1, 1, 1], [3_334, 3_333, 3_333]],
    [100, [1, 2], [33, 67]],
    [1_000, [2, 1, 1], [500, 250, 250]],
    [9_999, [3_333, 3_333, 3_334], [3_333, 3_333, 3_333]],
    [1, [1, 1, 1], [1, 0, 0]],
    [100_000_000_000, [3_333, 3_333, 3_334], [33_330_000_000, 33_330_000_000, 33_340_000_000]],
    [1_001, [1, 2, 3, 4], [100, 200, 300, 401]],
    [77_777, [99, 1, 50], [51_333, 518, 25_926]],
    [100_000_000_000, [60_000_000_000, 40_000_000_000], [60_000_000_000, 40_000_000_000]],
  ])("splits %j by %j like the database", (total, weights, parts) => {
    expect(allocate(total, weights)).toEqual(parts);
  });

  it("splits evenly when the total divides exactly", () => {
    expect(allocate(900, [1, 1, 1])).toEqual([300, 300, 300]);
  });

  it("gives leftover centavos to the lowest index when remainders tie", () => {
    expect(allocate(10_000, [1, 1, 1])).toEqual([3334, 3333, 3333]);
  });

  it("gives the leftover centavo to the largest remainder", () => {
    // Exact shares are 33.33 and 66.67: the second one is closer to rounding up.
    expect(allocate(100, [1, 2])).toEqual([33, 67]);
  });

  it("splits in proportion to the weights", () => {
    expect(allocate(1000, [2, 1, 1])).toEqual([500, 250, 250]);
  });

  it("supports percentages expressed in basis points", () => {
    expect(allocate(9999, [3333, 3333, 3334])).toEqual([3333, 3333, 3333]);
  });

  it("assigns nothing to members with zero weight", () => {
    expect(allocate(500, [0, 1, 1])).toEqual([0, 250, 250]);
  });

  it("returns zeros when the total is zero", () => {
    expect(allocate(0, [1, 2])).toEqual([0, 0]);
  });

  it("rejects a negative total", () => {
    expect(() => allocate(-1, [1])).toThrow(RangeError);
  });

  it("rejects a total that is not a whole number of centavos", () => {
    expect(() => allocate(10.5, [1])).toThrow(RangeError);
  });

  it("rejects an empty list of weights", () => {
    expect(() => allocate(100, [])).toThrow(RangeError);
  });

  it("rejects negative weights", () => {
    expect(() => allocate(100, [1, -1])).toThrow(RangeError);
  });

  it("rejects weights that are not integers", () => {
    expect(() => allocate(100, [0.5, 0.5])).toThrow(RangeError);
  });

  it("rejects weights that are all zero", () => {
    expect(() => allocate(100, [0, 0])).toThrow(RangeError);
  });

  it("stays exact when an amount times a weight does not fit in a number", () => {
    expect(allocate(Number.MAX_SAFE_INTEGER, [2, 1])).toEqual([
      6_004_799_503_160_661, 3_002_399_751_580_330,
    ]);
    expect(allocate(3, [10n ** 20n, 2n * 10n ** 20n])).toEqual([1, 2]);
    expect(() => allocate(3, [-1n, 2n])).toThrow(RangeError);
  });

  describe("properties", () => {
    // Up to 10 million pesos, up to 50 members, weights up to 100% in basis points.
    const totalArb = fc.integer({ min: 0, max: 1_000_000_000 });
    const weightsArb = fc
      .array(fc.integer({ min: 0, max: 10_000 }), { minLength: 1, maxLength: 50 })
      .filter((weights) => weights.some((weight) => weight > 0));

    it("parts always add up to the total", () => {
      fc.assert(
        fc.property(totalArb, weightsArb, (total, weights) => {
          const sum = allocate(total, weights).reduce((acc, part) => acc + part, 0);
          return sum === total;
        }),
      );
    });

    it("each part is less than one centavo away from its exact share", () => {
      fc.assert(
        fc.property(totalArb, weightsArb, (total, weights) => {
          const weightSum = weights.reduce((acc, weight) => acc + weight, 0);
          return allocate(total, weights).every((part, index) => {
            // Compare part with total * weight / weightSum using integers only.
            const exactTimesSum = total * (weights[index] ?? 0);
            return Math.abs(part * weightSum - exactTimesSum) < weightSum;
          });
        }),
      );
    });

    it("parts are non-negative integers", () => {
      fc.assert(
        fc.property(totalArb, weightsArb, (total, weights) =>
          allocate(total, weights).every((part) => Number.isInteger(part) && part >= 0),
        ),
      );
    });

    it("is deterministic", () => {
      fc.assert(
        fc.property(totalArb, weightsArb, (total, weights) => {
          expect(allocate(total, weights)).toEqual(allocate(total, weights));
        }),
      );
    });
  });
});
