import { describe, expect, it } from "vitest";
import type { Receipt } from "@/lib/receipts/receipt";
import { average, scoreReceipt, type ExpectedTicket } from "./score";

const expected: ExpectedTicket = {
  shop: "Café Río",
  date: "2026-12-18",
  total: 220.5,
  items: [75, 75, 70.5],
  currency: "MXN",
};

const read = (changes: Partial<Receipt> = {}): Receipt => ({
  is_receipt: true,
  shop: "CAFE RIO",
  date: "2026-12-18",
  currency: null,
  items: [75, 70.5, 75].map((amount) => ({ name: "Algo", quantity: 1, amount })),
  tax_added: 0,
  tip: 0,
  discount: 0,
  total: 220.5,
  category: "food",
  doubtful: [],
  ...changes,
});

describe("scoreReceipt", () => {
  it("accepts a perfect reading, whatever the order and the capitals", () => {
    expect(scoreReceipt(read(), expected)).toEqual({
      shop: true,
      date: true,
      total: true,
      items: 1,
    });
  });

  it.each([
    ["Café Río Reforma", true],
    ["Rio", true],
    ["Otro café", false],
    ["", false],
    [null, false],
  ])("compares the shop %j", (shop, right) => {
    expect(scoreReceipt(read({ shop }), expected).shop).toBe(right);
  });

  it("does not forgive a centavo in the total nor another day", () => {
    const score = scoreReceipt(read({ total: 220.51, date: "2026-12-17" }), expected);
    expect(score).toMatchObject({ total: false, date: false });
    expect(scoreReceipt(read({ total: null }), expected).total).toBe(false);
  });

  it("counts the items that are missing and the ones that were made up", () => {
    const items = (...amounts: number[]) =>
      scoreReceipt(
        read({ items: amounts.map((amount) => ({ name: "Algo", quantity: 1, amount })) }),
        expected,
      ).items;
    expect(items(75, 70.5)).toBeCloseTo(2 / 3);
    expect(items(75, 75, 75)).toBeCloseTo(2 / 3);
    expect(items(75, 75, 70.5, 10)).toBeCloseTo(3 / 4);
    expect(scoreReceipt(read({ items: [] }), { ...expected, items: [] }).items).toBe(1);
  });
});

it("a ticket that could not be read is all wrong", () => {
  expect(average([scoreReceipt(read(), expected), null])).toEqual({
    shop: 0.5,
    date: 0.5,
    total: 0.5,
    items: 0.5,
  });
});
