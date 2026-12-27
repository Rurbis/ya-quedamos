import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareWithTotal, type Receipt } from "./receipt";
import { reviewReceipt } from "./review";

/** With the kinds of lines that the AI misses: a discount with a minus, a donation and a few cents. */
const RECEIPT: Receipt = {
  is_receipt: true,
  shop: "Super La Esquina",
  date: "2026-12-18",
  currency: null,
  items: [62.5, 18.4, -9.2, 210, 35.6, 12, 0.7].map((amount) => ({
    name: "Artículo",
    quantity: 1,
    amount,
  })),
  tax_added: 0,
  tip: 0,
  discount: 0,
  total: 330,
  category: "groceries",
  doubtful: [],
};

describe("compareWithTotal", () => {
  it("knows when the lines and the total are the same", () => {
    expect(compareWithTotal(RECEIPT)).toEqual({ sum: 330, total: 330, isOff: false });
    // Shops round the total.
    expect(compareWithTotal({ ...RECEIPT, total: 329.5 })?.isOff).toBe(false);
    const extras = { tax_added: 16, tip: 10, discount: 6, total: 350 };
    expect(compareWithTotal({ ...RECEIPT, ...extras })?.isOff).toBe(false);
  });

  it("takes off once a discount that is printed on its line and at the end", () => {
    expect(compareWithTotal({ ...RECEIPT, discount: 9.2 })).toMatchObject({ sum: 330 });
    // Another amount is another discount.
    expect(compareWithTotal({ ...RECEIPT, discount: 9.3 })).toMatchObject({ sum: 320.7 });
  });

  it("knows when something was read wrong", () => {
    // The taxes instead of the total.
    expect(compareWithTotal({ ...RECEIPT, total: 41.32 })).toEqual({
      sum: 330,
      total: 41.32,
      isOff: true,
    });
    const items = RECEIPT.items.slice(0, -2);
    expect(compareWithTotal({ ...RECEIPT, items })).toMatchObject({ sum: 317.3, isOff: true });
    expect(compareWithTotal({ ...RECEIPT, total: 331 })?.isOff).toBe(true);
  });

  it("has nothing to compare without a total or without lines", () => {
    expect(compareWithTotal({ ...RECEIPT, total: null })).toBeNull();
    expect(compareWithTotal({ ...RECEIPT, items: [] })).toBeNull();
  });

  it("agrees with what the person is told", () => {
    const amount = fc.integer({ min: 1, max: 100_000 }).map((minor) => minor / 100);
    const amounts = fc.array(amount, { minLength: 1, maxLength: 20 });
    fc.assert(
      fc.property(amounts, amount, (lines, total) => {
        const items = lines.map((line) => ({ name: "Artículo", quantity: 1, amount: line }));
        const receipt = { ...RECEIPT, items, total };
        const { hints } = reviewReceipt(receipt, "MXN", "2026-12-26");
        expect(compareWithTotal(receipt)?.isOff).toBe(hints.items !== undefined);
      }),
    );
  });
});
