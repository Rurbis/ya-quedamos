import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CATEGORY_IDS } from "@/lib/expenses/categories";
import { allocate } from "@/lib/money/allocate";
import {
  addDays,
  amountTicks,
  formatTick,
  nameBucket,
  periodRange,
  summarize,
  timeUnitFor,
  type Spending,
} from "./insights";

const MEMBERS = ["ana", "luis", "sofi", "beto"];

/** An expense paid by one person and split in equal parts. */
function expense(
  spentOn: string,
  amountMinor: number,
  {
    category = "food",
    paidBy = "ana",
    between = MEMBERS,
  }: { category?: Spending["category"]; paidBy?: string; between?: string[] } = {},
): Spending {
  const parts = allocate(
    amountMinor,
    between.map(() => 1),
  );
  return {
    spentOn,
    amountMinor,
    category,
    payers: [{ memberId: paidBy, amountMinor }],
    split: between.map((memberId, index) => ({
      memberId,
      amountMinor: parts[index] ?? 0,
      weight: 1,
    })),
  };
}

const options = { range: null, today: "2026-12-21", meId: "ana", memberIds: MEMBERS };

describe("periodRange", () => {
  it("covers the whole Plan with nothing", () => {
    expect(periodRange("all", "2026-12-21")).toBeNull();
  });

  it("counts seven days with today", () => {
    expect(periodRange("week", "2026-12-21")).toEqual({ from: "2026-12-15", to: "2026-12-21" });
    expect(periodRange("week", "2027-01-03")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  it("takes the whole month, also in February of a leap year", () => {
    expect(periodRange("month", "2026-12-21")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodRange("month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("goes back to December of the year before in January", () => {
    expect(periodRange("lastMonth", "2027-01-15")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(periodRange("lastMonth", "2026-03-31")).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
  });
});

describe("summarize", () => {
  it("adds up a period and leaves the rest out", () => {
    const summary = summarize(
      [
        expense("2026-12-20", 40_000),
        expense("2026-12-21", 10_000, { category: "transport", paidBy: "luis" }),
        expense("2026-11-30", 99_900),
      ],
      { ...options, range: { from: "2026-12-01", to: "2026-12-31" } },
    );
    expect(summary.totalMinor).toBe(50_000);
    expect(summary.count).toBe(2);
    expect(summary.mineMinor).toBe(12_500);
  });

  it("puts the largest category first, with percentages that add up to 100", () => {
    const { categories } = summarize(
      [
        expense("2026-12-01", 10_000, { category: "fun" }),
        expense("2026-12-01", 10_000, { category: "food" }),
        expense("2026-12-02", 10_000, { category: "food" }),
        expense("2026-12-03", 10_000, { category: "lodging" }),
      ],
      options,
    );
    expect(categories).toEqual([
      { category: "food", amountMinor: 20_000, percent: 50 },
      { category: "lodging", amountMinor: 10_000, percent: 25 },
      { category: "fun", amountMinor: 10_000, percent: 25 },
    ]);
  });

  it("rounds thirds so that they still add up to 100", () => {
    const { categories } = summarize(
      [
        expense("2026-12-01", 100, { category: "food" }),
        expense("2026-12-01", 100, { category: "fun" }),
        expense("2026-12-01", 100, { category: "rent" }),
      ],
      options,
    );
    expect(categories.map(({ percent }) => percent)).toEqual([34, 33, 33]);
  });

  it("says what falls on each person and what they paid", () => {
    const { people } = summarize(
      [
        expense("2026-12-01", 30_000, { paidBy: "luis", between: ["ana", "luis", "sofi"] }),
        expense("2026-12-02", 5_000, { paidBy: "beto", between: ["ana"] }),
      ],
      options,
    );
    expect(people).toEqual([
      { memberId: "ana", partMinor: 15_000, paidMinor: 0, percent: 43 },
      { memberId: "luis", partMinor: 10_000, paidMinor: 30_000, percent: 29 },
      { memberId: "sofi", partMinor: 10_000, paidMinor: 0, percent: 28 },
      { memberId: "beto", partMinor: 0, paidMinor: 5_000, percent: 0 },
    ]);
  });

  it("breaks ties by order of arrival, and those who left go after", () => {
    const { people } = summarize(
      [expense("2026-12-01", 3_000, { paidBy: "ana", between: ["gone", "sofi", "luis"] })],
      options,
    );
    expect(people.map(({ memberId }) => memberId)).toEqual(["luis", "sofi", "gone", "ana"]);
  });

  it("has nothing to draw without expenses", () => {
    expect(summarize([], options)).toEqual({
      totalMinor: 0,
      count: 0,
      mineMinor: 0,
      categories: [],
      people: [],
      timeline: { unit: "day", buckets: [] },
    });
  });

  describe("over time", () => {
    it("goes day by day and counts the days without expenses as zero", () => {
      const { timeline } = summarize(
        [expense("2026-12-03", 500), expense("2026-12-01", 200), expense("2026-12-03", 100)],
        options,
      );
      expect(timeline).toEqual({
        unit: "day",
        buckets: [
          { from: "2026-12-01", to: "2026-12-01", amountMinor: 200 },
          { from: "2026-12-02", to: "2026-12-02", amountMinor: 0 },
          { from: "2026-12-03", to: "2026-12-03", amountMinor: 600 },
        ],
      });
    });

    it("shows a month up to today, or up to its last expense", () => {
      const month = { ...options, range: { from: "2026-12-01", to: "2026-12-31" } };
      const sofar = summarize([expense("2026-12-05", 100)], month);
      expect(sofar.timeline.buckets).toHaveLength(21);
      const ahead = summarize([expense("2026-12-25", 100)], month);
      expect(ahead.timeline.buckets.at(-1)?.from).toBe("2026-12-25");
      const past = summarize([expense("2026-11-05", 100)], {
        ...options,
        range: { from: "2026-11-01", to: "2026-11-30" },
      });
      expect(past.timeline.buckets).toHaveLength(30);
    });

    it("goes by week from Monday when it is longer than a month", () => {
      // 2026-12-02 is a Wednesday; 2027-01-20 too.
      const { timeline } = summarize(
        [expense("2026-12-02", 100), expense("2026-12-07", 50), expense("2027-01-20", 300)],
        options,
      );
      expect(timeline.unit).toBe("week");
      expect(timeline.buckets[0]).toEqual({
        from: "2026-11-30",
        to: "2026-12-06",
        amountMinor: 100,
      });
      expect(timeline.buckets[1]).toEqual({
        from: "2026-12-07",
        to: "2026-12-13",
        amountMinor: 50,
      });
      expect(timeline.buckets.at(-1)).toEqual({
        from: "2027-01-18",
        to: "2027-01-24",
        amountMinor: 300,
      });
    });

    it("goes by month across years when it is longer than half a year", () => {
      const { timeline } = summarize(
        [expense("2026-06-15", 100), expense("2027-02-28", 300)],
        options,
      );
      expect(timeline.unit).toBe("month");
      expect(timeline.buckets).toHaveLength(9);
      expect(timeline.buckets[0]).toEqual({
        from: "2026-06-01",
        to: "2026-06-30",
        amountMinor: 100,
      });
      expect(timeline.buckets.at(-1)).toEqual({
        from: "2027-02-01",
        to: "2027-02-28",
        amountMinor: 300,
      });
    });

    it("chooses the unit by the number of days", () => {
      expect([1, 31, 32, 182, 183].map(timeUnitFor)).toEqual([
        "day",
        "day",
        "week",
        "week",
        "month",
      ]);
    });
  });

  it("adds up to the total in every chart, to the centavo", () => {
    const day = fc.integer({ min: 0, max: 900 }).map((offset) => addDays("2025-06-01", offset));
    const spending = fc
      .record({
        day,
        amountMinor: fc.integer({ min: 1, max: 5_000_000 }),
        category: fc.constantFrom(...CATEGORY_IDS),
        paidBy: fc.constantFrom(...MEMBERS),
        between: fc.subarray(MEMBERS, { minLength: 1 }),
      })
      .map(({ day: spentOn, amountMinor, ...who }) => expense(spentOn, amountMinor, who));
    const range = fc.option(
      fc
        .tuple(day, fc.integer({ min: 0, max: 400 }))
        .map(([from, length]) => ({ from, to: addDays(from, length) })),
    );

    fc.assert(
      fc.property(fc.array(spending, { maxLength: 60 }), range, (expenses, chosen) => {
        const summary = summarize(expenses, { ...options, range: chosen, today: "2027-12-31" });
        const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
        expect(total(summary.categories.map(({ amountMinor }) => amountMinor))).toBe(
          summary.totalMinor,
        );
        expect(total(summary.people.map(({ partMinor }) => partMinor))).toBe(summary.totalMinor);
        expect(total(summary.people.map(({ paidMinor }) => paidMinor))).toBe(summary.totalMinor);
        expect(total(summary.timeline.buckets.map(({ amountMinor }) => amountMinor))).toBe(
          summary.totalMinor,
        );
        if (summary.count > 0) {
          expect(total(summary.categories.map(({ percent }) => percent))).toBe(100);
          expect(total(summary.people.map(({ percent }) => percent))).toBe(100);
        }
        // The columns follow each other without gaps or overlaps.
        summary.timeline.buckets.forEach((bucket, index, all) => {
          const next = all[index + 1];
          if (next) expect(addDays(bucket.to, 1)).toBe(next.from);
        });
      }),
    );
  });
});

describe("amountTicks", () => {
  it("climbs in round steps up to a top that holds the largest amount", () => {
    expect(amountTicks(123_456)).toEqual([0, 50_000, 100_000, 150_000]);
    expect(amountTicks(1_000)).toEqual([0, 250, 500, 750, 1_000]);
    expect(amountTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(amountTicks(1)).toEqual([0, 1]);
  });

  it("has only a zero when everything is zero", () => {
    expect(amountTicks(0)).toEqual([0]);
  });

  it("always reaches the largest amount with at most six marks", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 100_000_000_000 }), (max) => {
        const ticks = amountTicks(max);
        expect(ticks.at(-1)).toBeGreaterThanOrEqual(max);
        expect(ticks.length).toBeLessThanOrEqual(6);
        expect(ticks.every(Number.isSafeInteger)).toBe(true);
      }),
    );
  });
});

describe("formatTick", () => {
  it("drops the cents and shortens the large amounts", () => {
    expect(formatTick(0, "MXN")).toBe("$0");
    expect(formatTick(250_000, "MXN")).toBe("$2,500");
    expect(formatTick(1_250, "MXN")).toBe("$12.5");
    expect(formatTick(1_550_000, "MXN")).toMatch(/^\$15\.5\s?k$/);
  });

  it("knows currencies without cents", () => {
    expect(formatTick(2_500, "JPY")).toMatch(/^JPY\s2,500$/);
  });
});

describe("nameBucket", () => {
  it("names a day", () => {
    const day = { from: "2026-12-21", to: "2026-12-21" };
    expect(nameBucket(day, "day", "short")).toBe("21 dic");
    expect(nameBucket(day, "day", "long")).toBe("21 de diciembre");
    expect(nameBucket(day, "day", "long", true)).toBe("21 de diciembre de 2026");
  });

  it("names a week by its days", () => {
    expect(nameBucket({ from: "2026-12-14", to: "2026-12-20" }, "week", "short")).toBe("14 dic");
    expect(nameBucket({ from: "2026-12-14", to: "2026-12-20" }, "week", "long")).toBe(
      "Del 14 al 20 de diciembre",
    );
    expect(nameBucket({ from: "2026-12-28", to: "2027-01-03" }, "week", "long")).toBe(
      "Del 28 de diciembre al 3 de enero",
    );
  });

  it("names a month, with its year when it has to", () => {
    const month = { from: "2027-01-01", to: "2027-01-31" };
    expect(nameBucket(month, "month", "short")).toBe("ene");
    expect(nameBucket(month, "month", "short", true)).toMatch(/^ene\.? 2027$/);
    expect(nameBucket(month, "month", "long")).toBe("Enero de 2027");
  });
});
