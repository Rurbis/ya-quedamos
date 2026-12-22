import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  FREQUENCIES,
  addDays,
  describeSchedule,
  firstOnOrAfter,
  isFrequency,
  nextAfterCreating,
  nextOccurrence,
  todayInMexico,
  type Frequency,
} from "./schedule";

describe("nextOccurrence", () => {
  // The same cases as supabase/tests/recurring.test.sql: the screen shows what the database does.
  it.each([
    ["weekly", "2026-12-21", "2026-12-21", "2026-12-28"],
    ["weekly", "2026-12-21", "2026-12-27", "2026-12-28"],
    ["weekly", "2026-12-21", "2026-12-28", "2027-01-04"],
    ["weekly", "2026-12-23", "2026-12-21", "2026-12-23"],
    ["fortnightly", "2026-12-01", "2026-12-14", "2026-12-15"],
    ["fortnightly", "2026-12-01", "2026-12-15", "2026-12-31"],
    ["fortnightly", "2026-12-01", "2026-12-31", "2027-01-15"],
    ["fortnightly", "2026-12-01", "2027-02-27", "2027-02-28"],
    ["fortnightly", "2026-12-01", "2027-02-28", "2027-03-15"],
    ["monthly", "2026-12-21", "2026-12-20", "2026-12-21"],
    ["monthly", "2026-12-21", "2026-12-21", "2027-01-21"],
    ["monthly", "2026-01-31", "2026-01-31", "2026-02-28"],
    ["monthly", "2026-01-31", "2026-02-28", "2026-03-31"],
    ["monthly", "2024-01-31", "2024-02-01", "2024-02-29"],
    ["monthly", "2026-03-30", "2026-04-30", "2026-05-30"],
  ] as const)("%s from %s after %s is %s", (frequency, anchor, after, due) => {
    expect(nextOccurrence(frequency, anchor, after)).toBe(due);
  });

  const day = fc
    .date({
      min: new Date("2000-01-01T00:00:00Z"),
      max: new Date("2099-12-31T00:00:00Z"),
      noInvalidDate: true,
    })
    .map((date) => date.toISOString().slice(0, 10));
  const frequency = fc.constantFrom(...FREQUENCIES);

  /** Whether a recurring expense of that anchor is due that day. */
  function isDue(frequency: Frequency, anchor: string, day: string): boolean {
    const [year, month, date] = day.split("-").map(Number) as [number, number, number];
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (frequency === "weekly") return new Date(day).getUTCDay() === new Date(anchor).getUTCDay();
    if (frequency === "fortnightly") return date === 15 || date === last;
    return date === Math.min(Number(anchor.slice(8)), last);
  }

  it("is a day it is due", () => {
    fc.assert(
      fc.property(frequency, day, day, (frequency, anchor, after) => {
        expect(isDue(frequency, anchor, nextOccurrence(frequency, anchor, after))).toBe(true);
      }),
    );
  });

  it("is always later, and skips none", () => {
    fc.assert(
      fc.property(frequency, day, day, (frequency, anchor, after) => {
        const next = nextOccurrence(frequency, anchor, after);
        expect(next > after).toBe(true);
        for (let between = addDays(after, 1); between < next; between = addDays(between, 1)) {
          expect(isDue(frequency, anchor, between)).toBe(false);
        }
      }),
    );
  });
});

describe("the days around it", () => {
  it("starts on the chosen day, or the next fortnight", () => {
    expect(firstOnOrAfter("monthly", "2027-01-10")).toBe("2027-01-10");
    expect(firstOnOrAfter("weekly", "2027-01-10")).toBe("2027-01-10");
    expect(firstOnOrAfter("fortnightly", "2027-01-10")).toBe("2027-01-15");
    expect(firstOnOrAfter("fortnightly", "2027-01-15")).toBe("2027-01-15");
  });

  it("never goes back to the days before today", () => {
    expect(nextAfterCreating("weekly", "2026-11-02", "2026-12-21")).toBe("2026-12-28");
    expect(nextAfterCreating("monthly", "2026-12-21", "2026-12-21")).toBe("2027-01-21");
    expect(nextAfterCreating("monthly", "2026-12-22", "2026-12-21")).toBe("2027-01-22");
  });

  it("counts days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2024-03-01", -1)).toBe("2024-02-29");
  });

  it("are those of central Mexico", () => {
    // 05:59 UTC is still the day before in Mexico City; 06:00 is the same day.
    expect(todayInMexico(new Date("2026-12-22T05:59:00Z"))).toBe("2026-12-21");
    expect(todayInMexico(new Date("2026-12-22T06:00:00Z"))).toBe("2026-12-22");
  });
});

describe("describeSchedule", () => {
  it("names the days in words", () => {
    expect(describeSchedule("weekly", "2026-12-21")).toBe("Los lunes");
    expect(describeSchedule("weekly", "2026-12-26")).toBe("Los sábados");
    expect(describeSchedule("fortnightly", "2026-12-21")).toBe("Los días 15 y último de cada mes");
    expect(describeSchedule("monthly", "2026-12-21")).toBe("El día 21 de cada mes");
    expect(describeSchedule("monthly", "2026-12-30")).toBe(
      "El día 30 de cada mes, o el último si el mes es más corto",
    );
    expect(describeSchedule("monthly", "2026-12-31")).toBe("El último día de cada mes");
  });

  it("knows only three ways to repeat", () => {
    expect(FREQUENCIES.every(isFrequency)).toBe(true);
    expect(isFrequency("daily")).toBe(false);
    expect(isFrequency(null)).toBe(false);
  });
});
