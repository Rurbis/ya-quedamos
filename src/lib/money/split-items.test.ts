import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { splitByItem, type SharedItem } from "./split-items";

const PEOPLE = ["ana", "luis", "sofia"] as const;

const split = (total: number, ...items: [amountMinor: number, ...memberIds: string[]][]) =>
  Object.fromEntries(
    splitByItem(
      total,
      items.map(([amountMinor, ...memberIds]) => ({ amountMinor, memberIds })),
      PEOPLE,
    ),
  );

describe("splitByItem", () => {
  // The same cases as supabase/tests/receipts.test.sql: the browser draws what the database saves.
  it("charges each person what they had", () => {
    expect(split(20_000, [12_000, "ana"], [8_000, "luis"])).toEqual({ ana: 12_000, luis: 8_000 });
  });

  it("spreads the tip and the discounts in proportion to it", () => {
    expect(split(23_000, [12_000, "ana"], [8_000, "luis"])).toEqual({ ana: 13_800, luis: 9_200 });
    expect(split(15_000, [12_000, "ana"], [8_000, "luis"])).toEqual({ ana: 9_000, luis: 6_000 });
  });

  it("does not pile up the leftover centavos of each item on the first person", () => {
    const pizza: [number, ...string[]] = [1_000, ...PEOPLE];
    expect(split(13_000, pizza, pizza, pizza, [10_000, "sofia"])).toEqual({
      ana: 1_000,
      luis: 1_000,
      sofia: 11_000,
    });
  });

  it("gives the extra centavo to whoever arrived first, in any order they were marked", () => {
    expect(split(10_000, [10_000, "sofia", "ana", "luis"])).toEqual({
      ana: 3_334,
      luis: 3_333,
      sofia: 3_333,
    });
  });

  it("stays exact with the largest amounts", () => {
    expect(split(100_000_000_000, [60_000_000_000, ...PEOPLE], [40_000_000_000, "luis"])).toEqual({
      ana: 20_000_000_000,
      luis: 60_000_000_000,
      sofia: 20_000_000_000,
    });
  });

  it("leaves out what nobody had, and who had nothing", () => {
    expect(split(5_000, [5_000, "ana"], [2_000])).toEqual({ ana: 5_000 });
    expect(split(5_000)).toEqual({});
    expect(split(5_000, [5_000])).toEqual({});
  });

  const itemsArb = fc.array(
    fc.record<SharedItem>({
      amountMinor: fc.integer({ min: 1, max: 1_000_000_000 }),
      memberIds: fc.subarray([...PEOPLE], { minLength: 1 }),
    }),
    { minLength: 1, maxLength: 100 },
  );
  const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0);

  it("always adds up to the total", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100_000_000_000 }), itemsArb, (total, items) => {
        expect(sum(splitByItem(total, items, PEOPLE).values())).toBe(total);
      }),
    );
  });

  it("charges the exact price of what is not shared when there is nothing to spread", () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const own = items.map(({ amountMinor, memberIds }) => ({
          amountMinor,
          memberIds: memberIds.slice(0, 1),
        }));
        const parts = splitByItem(sum(own.map((item) => item.amountMinor)), own, PEOPLE);
        for (const [id, part] of parts) {
          const had = own.filter(({ memberIds }) => memberIds.includes(id));
          expect(part).toBe(sum(had.map((item) => item.amountMinor)));
        }
      }),
    );
  });

  it("is never a centavo away from the exact part", () => {
    fc.assert(
      fc.property(itemsArb, (items) => {
        const total = sum(items.map((item) => item.amountMinor));
        for (const [id, part] of splitByItem(total, items, PEOPLE)) {
          // In sixths of a centavo, what one, two or three people share is a whole number.
          const exact = sum(
            items
              .filter(({ memberIds }) => memberIds.includes(id))
              .map(({ amountMinor, memberIds }) => (amountMinor * 6) / memberIds.length),
          );
          expect(Math.abs(part * 6 - exact)).toBeLessThanOrEqual(6);
        }
      }),
    );
  });
});
