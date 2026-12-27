import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  cleanNote,
  draftOf,
  newDraft,
  parsePercent,
  readDraft,
  withNewcomers,
  withToday,
  type ExpenseDraft,
} from "./draft";
import { MAX_AMOUNT_MINOR, type Expense } from "./expenses";
import { newItem } from "./items";

const PEOPLE = ["ana", "luis", "sofia"] as const;
const TODAY = "2026-12-19";

const read = (changes: Partial<ExpenseDraft>, currency = "MXN") =>
  readDraft({ ...newDraft("ana", PEOPLE, TODAY), ...changes }, PEOPLE, currency, TODAY);

describe("a new expense", () => {
  it("only needs an amount: you paid, for everybody, today", () => {
    expect(read({ amount: "100" }).details).toEqual({
      description: "Otros",
      amountMinor: 10_000,
      spentOn: TODAY,
      category: "other",
      notes: null,
      method: "equal",
      payers: [{ memberId: "ana", amountMinor: 10_000 }],
      split: PEOPLE.map((memberId) => ({ memberId, value: 1 })),
      items: [],
      extras: {},
    });
  });

  it("takes its category from the description until you choose one", () => {
    expect(read({ amount: "100", description: " Tacos  al pastor " }).details).toMatchObject({
      description: "Tacos al pastor",
      category: "food",
    });
    expect(read({ amount: "100", description: "Tacos", category: "fun" }).details?.category).toBe(
      "fun",
    );
    expect(read({ amount: "100", category: "rent" }).details?.description).toBe("Renta");
  });

  it("is not ready without an amount that makes sense", () => {
    expect(read({}).problems.amount).toBe("missing");
    expect(read({ amount: "0.00" }).problems.amount).toBe("missing");
    expect(read({ amount: "mil" }).problems.amount).toBe("unreadable");
    expect(read({ amount: "10.999" }).problems.amount).toBe("unreadable");
    expect(read({ amount: "1000000000" }).amountMinor).toBe(MAX_AMOUNT_MINOR);
    expect(read({ amount: "1000000000.01" }).problems.amount).toBe("too_large");
    for (const amount of ["", "0", "mil", "1000000000.01"]) {
      expect(read({ amount }).details).toBeNull();
    }
  });

  it("is not for a day to come, nor without a day", () => {
    for (const spentOn of ["", "2026-12-20", "1999-12-31", "ayer"]) {
      expect(read({ amount: "100", spentOn }).problems.day, spentOn).toBe(true);
      expect(read({ amount: "100", spentOn }).details).toBeNull();
    }
    expect(read({ amount: "100", spentOn: "2000-01-01" }).details).not.toBeNull();
  });
});

describe("somebody who comes into the Plan while the form is there", () => {
  const before = newDraft("ana", ["ana"], TODAY);
  const parts = (draft: ExpenseDraft, people: readonly string[]) =>
    readDraft({ ...draft, amount: "100" }, people, "MXN", TODAY).details?.split;

  it("takes part like everybody else, split equally or in shares", () => {
    const draft = withNewcomers(before, ["ana"], ["luis", "sofia"]);
    const all = PEOPLE.map((memberId) => ({ memberId, value: 1 }));
    expect(parts(draft, PEOPLE)).toEqual(all);
    expect(parts({ ...draft, method: "shares" }, PEOPLE)).toEqual(all);
  });

  it("stays out when it was already chosen who takes part", () => {
    const chosen = {
      ...newDraft("ana", ["ana", "luis"], TODAY),
      included: ["ana"],
      shares: { ana: 2, luis: 0 },
    };
    const draft = withNewcomers(chosen, ["ana", "luis"], ["sofia"]);
    expect(parts(draft, PEOPLE)).toEqual([{ memberId: "ana", value: 1 }]);
    expect(parts({ ...draft, method: "shares" }, PEOPLE)).toEqual([{ memberId: "ana", value: 2 }]);
  });

  it("changes nothing else that was typed", () => {
    const typed = { ...before, description: "Tacos", exact: { ana: "100" } };
    expect(withNewcomers(typed, ["ana"], ["luis"])).toMatchObject({
      description: "Tacos",
      exact: { ana: "100" },
      payerId: "ana",
    });
  });
});

describe("a form that waited until the next day", () => {
  const TOMORROW = "2026-12-20";
  const waiting = newDraft("ana", PEOPLE, TODAY);

  it("is for the day it is opened, when nothing was typed", () => {
    expect(withToday(waiting, TODAY, TOMORROW)).toEqual({ ...waiting, spentOn: TOMORROW });
  });

  it("keeps its day when something was typed, or another day was chosen", () => {
    for (const typed of [
      { amount: "100" },
      { description: "Tacos" },
      { notes: "Con Luis" },
      { spentOn: "2026-12-01" },
    ]) {
      const draft = { ...waiting, ...typed };
      expect(withToday(draft, TODAY, TOMORROW)).toEqual(draft);
    }
  });
});

describe("several people who paid", () => {
  const several = { amount: "100", severalPayers: true };

  it("have to add up to the amount", () => {
    const reading = read({ ...several, paid: { luis: "40", ana: "60.00", sofia: "" } });
    expect(reading.problems.payers).toBeNull();
    expect(reading.details?.payers).toEqual([
      { memberId: "ana", amountMinor: 6_000 },
      { memberId: "luis", amountMinor: 4_000 },
    ]);
  });

  it("say what is missing or left over", () => {
    expect(read({ ...several, paid: { ana: "60" } }).problems.payers).toEqual({
      kind: "gap",
      gap: 4_000,
    });
    expect(read({ ...several, paid: { ana: "160" } }).problems.payers).toEqual({
      kind: "gap",
      gap: -6_000,
    });
    expect(read({ ...several, paid: { ana: "60" } }).details).toBeNull();
  });

  it("point at whoever has something that is not an amount", () => {
    expect(read({ ...several, paid: { ana: "100", luis: "x" } }).problems.payers).toEqual({
      kind: "unreadable",
      memberIds: ["luis"],
    });
  });

  it("leave out whoever is not in the Plan", () => {
    expect(read({ ...several, paid: { beto: "100" } }).problems.payers).toEqual({
      kind: "gap",
      gap: 10_000,
    });
  });
});

describe("the ways to split", () => {
  const parts = (changes: Partial<ExpenseDraft>) => [...read(changes).parts.values()];

  // The same cases as supabase/tests/ledger.test.sql: the browser draws what the database saves.
  it("gives the extra centavos to whoever arrived first", () => {
    expect(parts({ amount: "100" })).toEqual([3_334, 3_333, 3_333]);
    expect(parts({ amount: "0.01", included: ["ana", "luis"] })).toEqual([1, 0]);
    expect(
      parts({ amount: "10", method: "shares", shares: { ana: 2, luis: 1, sofia: 1 } }),
    ).toEqual([500, 250, 250]);
    expect(
      parts({
        amount: "99.99",
        method: "percent",
        percent: { ana: "33.33", luis: "33.33", sofia: "33.34" },
      }),
    ).toEqual([3_333, 3_333, 3_333]);
  });

  it("is in the order of the Plan, not in the one people were chosen", () => {
    expect(read({ amount: "100", included: ["sofia", "ana"] }).parts).toEqual(
      new Map([
        ["ana", 5_000],
        ["sofia", 5_000],
      ]),
    );
  });

  it("needs somebody", () => {
    expect(read({ amount: "100", included: [] }).problems.split).toEqual({ kind: "nobody" });
    expect(read({ amount: "100", method: "shares", shares: { ana: 0 } }).problems.split).toEqual({
      kind: "nobody",
    });
  });

  it("says what is left to assign with exact amounts", () => {
    const exact = { amount: "300", method: "exact" } as const;
    expect(read({ ...exact, exact: { luis: "100" } }).problems.split).toEqual({
      kind: "gap",
      gap: 20_000,
    });
    expect(read({ ...exact, exact: { luis: "100", ana: "250" } }).problems.split).toEqual({
      kind: "gap",
      gap: -5_000,
    });
    expect(read({ ...exact, exact: { luis: "100", sofia: "200" } }).details?.split).toEqual([
      { memberId: "luis", value: 10_000 },
      { memberId: "sofia", value: 20_000 },
    ]);
  });

  it("says what is left to reach 100 %, and draws the parts so far", () => {
    const percent = { amount: "200", method: "percent" } as const;
    const halfway = read({ ...percent, percent: { ana: "25", luis: "12.5" } });
    expect(halfway.problems.split).toEqual({ kind: "gap", gap: 6_250 });
    expect([...halfway.parts.values()]).toEqual([5_000, 2_500]);

    const beyond = read({ ...percent, percent: { ana: "60", luis: "41" } });
    expect(beyond.problems.split).toEqual({ kind: "gap", gap: -100 });
    expect(beyond.parts.size).toBe(0);

    expect(read({ ...percent, percent: { ana: "150" } }).problems.split).toEqual({
      kind: "unreadable",
      memberIds: ["ana"],
    });
  });

  it("always adds up to the amount, however it is split", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: MAX_AMOUNT_MINOR }),
        fc.array(fc.integer({ min: 0, max: 99 }), { minLength: 1, maxLength: 50 }),
        (amountMinor, weights) => {
          fc.pre(weights.some((weight) => weight > 0));
          const people = weights.map((_, index) => `m${index}`);
          const shares = Object.fromEntries(weights.map((weight, index) => [`m${index}`, weight]));
          const { details, parts } = readDraft(
            {
              ...newDraft("m0", people, TODAY),
              amount: `${Math.floor(amountMinor / 100)}.${String(amountMinor % 100).padStart(2, "0")}`,
              method: "shares",
              shares,
            },
            people,
            "MXN",
            TODAY,
          );
          expect(details?.amountMinor).toBe(amountMinor);
          expect([...parts.values()].reduce((total, part) => total + part, 0)).toBe(amountMinor);
        },
      ),
    );
  });
});

describe("splitting by item", () => {
  const item = (amountMinor: number, ...memberIds: string[]) =>
    newItem({ name: "Tacos", amountMinor, memberIds });
  const byItem = (amount: string, ...items: ReturnType<typeof item>[]) =>
    read({ amount, method: "items", items });

  it("is ready when every item has an owner", () => {
    const reading = byItem("230", item(12_000, "ana"), item(8_000, "luis"));
    expect(reading.problems.split).toBeNull();
    expect([...reading.parts]).toEqual([
      ["ana", 13_800],
      ["luis", 9_200],
    ]);
    expect(reading.details).toMatchObject({
      method: "items",
      split: [],
      items: [
        { name: "Tacos", amountMinor: 12_000, memberIds: ["ana"] },
        { name: "Tacos", amountMinor: 8_000, memberIds: ["luis"] },
      ],
    });
    expect(reading.details?.items[0]).not.toHaveProperty("id");
  });

  it("keeps the discount and the tip, which follow what each one had", () => {
    const items = [item(10_000, "ana"), item(20_000, "luis")];
    const extras = { discount: 3_000 };
    const reading = read({ amount: "270", method: "items", items, extras });
    expect([...reading.parts]).toEqual([
      ["ana", 9_000],
      ["luis", 18_000],
    ]);
    expect(reading.details?.extras).toEqual(extras);
  });

  it("says how many are left, and draws what is already somebody's", () => {
    const reading = byItem("200", item(12_000, "ana"), item(5_000), item(3_000));
    expect(reading.problems.split).toEqual({ kind: "unassigned", count: 2 });
    expect([...reading.parts]).toEqual([["ana", 12_000]]);
    expect(reading.details).toBeNull();
  });

  it("needs items", () => {
    expect(byItem("200").problems.split).toEqual({ kind: "no_items" });
    expect(byItem("200").parts.size).toBe(0);
    expect(byItem("200", item(20_000)).parts.size).toBe(0);
  });

  it("does not save the items of a draft that is split another way", () => {
    const items = [item(20_000, "ana")];
    expect(read({ amount: "200", items, extras: { tip: 100 } }).details).toMatchObject({
      method: "equal",
      items: [],
      extras: {},
    });
  });
});

describe("parsePercent", () => {
  it("reads up to two decimals, with a dot or a comma", () => {
    expect(parsePercent("33.33")).toBe(3_333);
    expect(parsePercent("33,3")).toBe(3_330);
    expect(parsePercent(" 50 % ")).toBe(5_000);
    expect(parsePercent(".5")).toBe(50);
    expect(parsePercent("100")).toBe(10_000);
  });

  it("refuses the rest", () => {
    for (const text of ["", "%", ".", "100.01", "33.333", "-5", "1e2", "mitad"]) {
      expect(parsePercent(text), text).toBeNull();
    }
  });
});

describe("cleanNote", () => {
  it("keeps the lines and tidies up each one", () => {
    expect(cleanNote("  Con  propina \r\n\r\n\tPagó Dani\u200b ")).toBe("Con propina\n\nPagó Dani");
  });

  it("is nothing when there is nothing to read", () => {
    expect(cleanNote(" \n\u200b \n")).toBeNull();
  });
});

describe("editing", () => {
  const saved: Expense = {
    id: "e1",
    description: "Cena",
    amountMinor: 12_050,
    spentOn: "2026-12-01",
    category: "food",
    notes: "Con propina",
    method: "equal",
    authorId: "ana",
    version: 3,
    createdAt: "2026-12-01T20:00:00Z",
    deletedAt: null,
    deletedById: null,
    recurringId: null,
    payers: [{ memberId: "luis", amountMinor: 12_050 }],
    split: [
      { memberId: "ana", amountMinor: 6_025, weight: 1 },
      { memberId: "luis", amountMinor: 6_025, weight: 1 },
    ],
    receiptPath: null,
    items: [],
    extras: {},
  };
  const details = {
    description: "Cena",
    amountMinor: 12_050,
    spentOn: "2026-12-01",
    category: "food",
    notes: "Con propina",
  };

  it.each<[string, Partial<Expense>, object]>([
    [
      "equal parts",
      {},
      {
        method: "equal",
        payers: [{ memberId: "luis", amountMinor: 12_050 }],
        split: [
          { memberId: "ana", value: 1 },
          { memberId: "luis", value: 1 },
        ],
      },
    ],
    [
      "exact amounts and several payers",
      {
        method: "exact",
        payers: [
          { memberId: "ana", amountMinor: 50 },
          { memberId: "sofia", amountMinor: 12_000 },
        ],
        split: [{ memberId: "sofia", amountMinor: 12_050, weight: null }],
      },
      {
        method: "exact",
        payers: [
          { memberId: "ana", amountMinor: 50 },
          { memberId: "sofia", amountMinor: 12_000 },
        ],
        split: [{ memberId: "sofia", value: 12_050 }],
      },
    ],
    [
      "percentages",
      {
        method: "percent",
        split: [
          { memberId: "ana", amountMinor: 4_016, weight: 3_333 },
          { memberId: "luis", amountMinor: 8_034, weight: 6_667 },
        ],
      },
      {
        method: "percent",
        split: [
          { memberId: "ana", value: 3_333 },
          { memberId: "luis", value: 6_667 },
        ],
      },
    ],
    [
      "shares",
      { method: "shares", split: [{ memberId: "luis", amountMinor: 12_050, weight: 4 }] },
      { method: "shares", split: [{ memberId: "luis", value: 4 }] },
    ],
    [
      "items",
      {
        method: "items",
        split: [{ memberId: "luis", amountMinor: 12_050, weight: null }],
        items: [{ name: "Tacos", amountMinor: 10_000, memberIds: ["luis"] }],
        extras: { tip: 2_050 },
      },
      {
        method: "items",
        split: [],
        items: [{ name: "Tacos", amountMinor: 10_000, memberIds: ["luis"] }],
        extras: { tip: 2_050 },
      },
    ],
  ])("leaves an expense with %s as it was when nothing changes", (_, expense, expected) => {
    const draft = draftOf({ ...saved, ...expense }, "MXN");
    expect(readDraft(draft, PEOPLE, "MXN", TODAY).details).toMatchObject({
      ...details,
      ...expected,
    });
  });

  it("starts the other ways to split with the people who were in it", () => {
    const draft = draftOf(saved, "MXN");
    expect(draft.included).toEqual(["ana", "luis"]);
    expect(draft.shares).toEqual({ ana: 1, luis: 1 });
    expect(draftOf({ ...saved, notes: null }, "MXN").notes).toBe("");
  });

  it("keeps the ticket it had", () => {
    expect(draftOf({ ...saved, receiptPath: "playa/1.jpg" }, "MXN").ticket).toBe("playa/1.jpg");
    expect(draftOf(saved, "MXN").ticket).toBeNull();
  });
});
