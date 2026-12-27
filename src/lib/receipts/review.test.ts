import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import { MAX_ITEMS, sumItems } from "@/lib/expenses/items";
import { parseMoney } from "@/lib/money/parse-money";
import type { Receipt } from "./receipt";
import { reviewReceipt } from "./review";

const TODAY = "2026-12-19";

const receipt = (changes: Partial<Receipt> = {}): Receipt => ({
  is_receipt: true,
  shop: "Tacos Don Beto",
  date: "2026-12-18",
  currency: "MXN",
  items: [
    { name: "Tacos al pastor", quantity: 3, amount: 75 },
    { name: "Agua de jamaica", quantity: 1, amount: 35.5 },
  ],
  tax_added: 0,
  tip: 0,
  discount: 0,
  total: 110.5,
  category: "food",
  doubtful: [],
  ...changes,
});

const review = (changes: Partial<Receipt> = {}, currency = "MXN") =>
  reviewReceipt(receipt(changes), currency, TODAY);

describe("a ticket that adds up", () => {
  it("fills the expense and has nothing to warn about", () => {
    const { draft, hints } = review();
    expect(hints).toEqual({});
    expect(draft).toMatchObject({
      amount: "110.50",
      description: "Tacos Don Beto",
      category: "food",
      spentOn: "2026-12-18",
      items: [
        { name: "3 × Tacos al pastor", amountMinor: 7500, memberIds: [] },
        { name: "Agua de jamaica", amountMinor: 3550, memberIds: [] },
      ],
    });
  });

  it("counts taxes, tip and discounts, also the ones printed as one more line", () => {
    const { draft, hints } = review({
      items: [
        { name: "Cena", quantity: 1, amount: 100 },
        { name: "Promo 2x1", quantity: 1, amount: -20 },
      ],
      tax_added: 16,
      tip: 10,
      discount: 6,
      total: 100,
    });
    expect(hints).toEqual({});
    expect(draft.items).toHaveLength(1);
    expect(draft.extras).toEqual({ discount: 2_600, tip: 1_000, tax: 1_600 });
  });

  it("takes off once a discount that is printed twice", () => {
    const { draft, hints } = review({
      items: [
        { name: "Agua", quantity: 1, amount: 0.5 },
        { name: "Refresco", quantity: 1, amount: 55 },
        { name: "Refresco", quantity: 1, amount: 55 },
        { name: "Refresco 2X$90", quantity: 1, amount: -20 },
      ],
      discount: 20,
      total: 90.5,
    });
    expect(hints).toEqual({});
    expect(draft).toMatchObject({ amount: "90.50", extras: { discount: 2_000 } });
  });

  it("lets the shop round the total", () => {
    expect(review({ total: 110 }).hints).toEqual({});
    expect(review({ total: 111 }).hints).toEqual({});
  });

  it("works with a currency without cents", () => {
    const { draft, hints } = review(
      { currency: "JPY", items: [{ name: "Ramen", quantity: 1, amount: 980 }], total: 980 },
      "JPY",
    );
    expect(draft).toMatchObject({ amount: "980", items: [{ amountMinor: 980 }] });
    expect(hints).toEqual({});
  });
});

describe("the total", () => {
  it("says it when the items do not add up, and keeps what the ticket says", () => {
    const { draft, hints } = review({ total: 150 });
    expect(draft.amount).toBe("150");
    expect(hints.amount).toMatch(/suma \$110\.50.*total dice \$150\.00/);
    expect(hints.items).toBeDefined();
  });

  it("uses the sum when it could not be read", () => {
    const { draft, hints } = review({ total: null, tip: 10 });
    expect(draft.amount).toBe("120.50");
    expect(hints.amount).toContain("suma de los artículos");
  });

  it("leaves it empty when there is nothing to add up, or when it cannot be", () => {
    expect(review({ total: null, items: [] }).draft.amount).toBe("");
    expect(review({ total: 0, items: [] }).draft.amount).toBe("");
    expect(review({ total: 1e12, items: [] }).draft.amount).toBe("");
    expect(review({ total: null, items: [] }).hints.amount).toContain("Escríbelo");
  });

  it("does not take the amount of a ticket in another currency", () => {
    const { draft, hints } = review({ currency: "usd" });
    expect(draft.amount).toBe("");
    expect(hints.amount).toContain("está en USD y este Plan usa MXN");
    expect(review({ currency: null }).hints).toEqual({});
  });

  it("asks to compare what was hard to read", () => {
    const { hints } = review({ doubtful: ["total", "items", "shop", "date"] });
    expect(Object.keys(hints).sort()).toEqual(["amount", "description", "items", "spentOn"]);
  });
});

describe("the day", () => {
  it("uses today when the ticket has none, or one that does not exist", () => {
    for (const date of [null, "18/12/2026", "2026-02-30", "2026-13-01", "1999-12-31"]) {
      const { draft, hints } = review({ date });
      expect(draft.spentOn).toBe(TODAY);
      expect(hints.spentOn).toContain("No se leía la fecha");
    }
  });

  it("uses today when the one it says has not come yet", () => {
    const { draft, hints } = review({ date: "2026-12-21" });
    expect(draft.spentOn).toBe(TODAY);
    expect(hints.spentOn).toContain("21 de diciembre");
  });

  it("keeps an old one, but asks about it", () => {
    const { draft, hints } = review({ date: "2025-01-05" });
    expect(draft.spentOn).toBe("2025-01-05");
    expect(hints.spentOn).toContain("más de un año");
    expect(review({ date: "2025-12-19" }).hints).toEqual({});
  });
});

describe("the items", () => {
  it("leaves out what costs nothing, and names what has no name", () => {
    const { draft } = review({
      items: [
        { name: "Sin cebolla", quantity: 1, amount: 0 },
        { name: " ", quantity: 1, amount: 110.5 },
      ],
    });
    expect(draft.items).toMatchObject([{ name: "Artículo", amountMinor: 11_050 }]);
  });

  it("only counts whole units", () => {
    const items = [0.735, 250, -2, 2].map((quantity) => ({ name: "Queso", quantity, amount: 10 }));
    expect(review({ items }).draft.items.map(({ name }) => name)).toEqual([
      "Queso",
      "Queso",
      "Queso",
      "2 × Queso",
    ]);
  });

  it("puts together the ones that do not fit, without losing a cent", () => {
    const items = Array.from({ length: 130 }, () => ({ name: "Pan", quantity: 1, amount: 1.01 }));
    const { draft, hints } = review({ items, total: 131.3 });
    expect(hints).toEqual({});
    expect(draft.items).toHaveLength(MAX_ITEMS);
    expect(draft.items.at(-1)).toMatchObject({ name: "Otros artículos", amountMinor: 3131 });
  });

  it("keeps long or strange names as plain, short text", () => {
    const shop = `<b>${"Ñ".repeat(300)}</b>\n`;
    const { draft } = review({ shop, items: [{ name: shop, quantity: 1, amount: 110.5 }] });
    expect([...draft.description].length).toBeLessThanOrEqual(80);
    expect([...(draft.items[0]?.name ?? "")].length).toBeLessThanOrEqual(60);
    expect(draft.description).not.toContain("\n");
  });
});

it("warns exactly when the total is one peso or more away from the rest", () => {
  const cents = fc.integer({ min: 1, max: 500_000 });
  fc.assert(
    fc.property(
      fc.array(cents, { minLength: 1 }),
      cents,
      fc.integer({ min: -300, max: 300 }),
      (prices, tip, off) => {
        const items = prices.map((price) => ({ name: "Algo", quantity: 1, amount: price / 100 }));
        const total = prices.reduce((sum, price) => sum + price, tip) + off;
        fc.pre(total > 0 && prices.length <= MAX_ITEMS);
        const { draft, hints } = review({ items, tip: tip / 100, total: total / 100 });
        expect(parseMoney(draft.amount, "MXN")).toBe(total);
        expect(sumItems(draft.items)).toBe(total - tip - off);
        expect(hints.amount !== undefined).toBe(Math.abs(off) >= 100);
      },
    ),
  );
});

it("never invents an amount the form would not take, whatever the AI says", () => {
  const amount = fc.double({ min: -1e15, max: 1e15, noNaN: true });
  fc.assert(
    fc.property(
      fc.record({
        items: fc.array(
          fc.record({ name: fc.string(), quantity: fc.double({ noNaN: true }), amount }),
        ),
        tax_added: amount,
        tip: amount,
        discount: amount,
        total: fc.option(amount, { nil: null }),
        shop: fc.option(fc.string(), { nil: null }),
        date: fc.option(fc.string(), { nil: null }),
      }),
      (changes) => {
        const { draft, hints } = review(changes);
        for (const item of draft.items) {
          expect(Number.isSafeInteger(item.amountMinor)).toBe(true);
          expect(item.amountMinor).toBeGreaterThan(0);
          expect(item.name.trim()).not.toBe("");
        }
        expect(draft.items.length).toBeLessThanOrEqual(MAX_ITEMS);
        if (draft.amount === "") expect(hints.amount).toBeDefined();
        else {
          const minor = parseMoney(draft.amount, "MXN") ?? 0;
          expect(minor).toBeGreaterThan(0);
          expect(minor).toBeLessThanOrEqual(MAX_AMOUNT_MINOR);
        }
      },
    ),
  );
});
