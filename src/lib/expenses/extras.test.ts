import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  EXTRA_KINDS,
  explainRest,
  extraLines,
  listExtras,
  makeExtras,
  readExtras,
  readLines,
  sumExtras,
} from "./extras";

describe("the rest of a bill", () => {
  it("adds up, with the discount taken off", () => {
    expect(sumExtras({})).toBe(0);
    expect(sumExtras({ discount: 3_000 })).toBe(-3_000);
    expect(sumExtras({ discount: 3_000, tip: 4_000, tax: 1_600, other: 500 })).toBe(3_100);
  });

  it("shows each one on its own line", () => {
    expect(listExtras({ tip: 4_000, discount: 3_000 }, 30_000, 31_000)).toEqual([
      { label: "Descuento", amountMinor: -3_000 },
      { label: "Propina", amountMinor: 4_000 },
    ]);
  });

  it("says what is left when it is not the total", () => {
    expect(listExtras({ tip: 4_000 }, 30_000, 35_000)).toEqual([
      { label: "Propina", amountMinor: 4_000 },
      { label: "Diferencia con el total", amountMinor: 1_000 },
    ]);
    // Without a total there is nothing to compare with.
    expect(listExtras({ tip: 4_000 }, 30_000, null)).toHaveLength(1);
  });

  it("guesses what the difference is when nobody wrote anything", () => {
    expect(listExtras({}, 30_000, 33_000)).toEqual([
      { label: "Propina, impuestos y otros", amountMinor: 3_000 },
    ]);
    expect(listExtras({}, 30_000, 27_000)).toEqual([{ label: "Descuento", amountMinor: -3_000 }]);
    expect(listExtras({}, 30_000, 30_000)).toEqual([]);
  });

  it("starts from the difference when it is going to be corrected", () => {
    expect(explainRest({}, 30_000, 27_000)).toEqual({ discount: 3_000 });
    expect(explainRest({ tip: 1_000 }, 30_000, 33_000)).toEqual({ tip: 1_000, other: 2_000 });
    expect(explainRest({ discount: 1_000 }, 30_000, 27_000)).toEqual({ discount: 3_000 });
    expect(explainRest({}, 30_000, null)).toEqual({});
  });

  it("always explains the whole total", () => {
    const amount = fc.integer({ min: 0, max: 1_000_000 });
    const extras = fc.record({ discount: amount, tip: amount, tax: amount, other: amount });
    fc.assert(
      fc.property(extras, amount, amount, (some, items, total) => {
        const whole = explainRest(makeExtras(some), items, total);
        expect(items + sumExtras(whole)).toBe(total);
        expect(Object.values(whole).every((value) => value > 0)).toBe(true);
        const lines = listExtras(makeExtras(some), items, total);
        expect(lines.reduce((sum, { amountMinor }) => sum + amountMinor, items)).toBe(total);
      }),
    );
  });

  it("reads what was typed", () => {
    const read = (typed: object, items = 30_005) =>
      readExtras(
        { discount: "", tip: "", tax: "", other: "", ...typed },
        items,
        "MXN",
        100_000_000_000,
      );
    expect(read({ discount: "30", tip: "0", tax: " " })).toEqual({
      extras: { discount: 3_000 },
      totalMinor: 27_005,
      problems: {},
    });
    expect(read({ tip: "1,250.50" }).totalMinor).toBe(155_055);
    expect(read({ tip: "diez" })).toMatchObject({ extras: {}, problems: { tip: "unreadable" } });
    expect(read({ tax: "1000000000.01" }).problems).toEqual({ tax: "too_large" });
    // Something has to be left to pay.
    expect(read({ discount: "300.05" }).problems).toEqual({ discount: "too_large" });
    expect(read({ discount: "300" }).problems).toEqual({});
    expect(read({ discount: "400", tip: "150" }).problems).toEqual({});
    expect(read({ tip: "1", other: "1000000000" }).problems).toEqual({ other: "too_large" });
  });

  it("comes back from the database as it was sent", () => {
    const extras = { discount: 3_000, tip: 4_000, tax: 1_600, other: 500 };
    const tacos = { name: "Tacos", amount_minor: 9_000, member_ids: ["ana"] };
    expect(extraLines(extras).map(({ kind }) => kind)).toEqual([...EXTRA_KINDS]);
    expect(readLines([tacos, ...extraLines(extras)])).toEqual({
      items: [{ name: "Tacos", amountMinor: 9_000, memberIds: ["ana"] }],
      extras,
    });
    expect(readLines([{ ...tacos, kind: "item" }]).extras).toEqual({});
  });
});
