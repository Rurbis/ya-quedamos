import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { coveredParts } from "./covered-parts";
import type { AccountLine } from "./settlements";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 12, minute)).toISOString();

const expense = (
  id: string,
  netMinor: number,
  minute: number,
  day = "2026-12-01",
): AccountLine => ({
  kind: "expense",
  id,
  day,
  at: at(minute),
  description: id,
  category: "other",
  paidMinor: Math.max(netMinor, 0),
  partMinor: Math.max(-netMinor, 0),
  netMinor,
});

const payment = (netMinor: number, minute: number): AccountLine => ({
  kind: "settlement",
  id: `payment-${minute}`,
  day: "2026-12-01",
  at: at(minute),
  otherId: "ana",
  netMinor,
});

const read = (...lines: AccountLine[]) =>
  Object.fromEntries(coveredParts({ lines, hasMore: false }, 0));

describe("coveredParts", () => {
  it("covers nothing while nobody has paid, even if it adds up to nothing", () => {
    expect(read(expense("tacos", -100, 1), expense("taxi", 100, 2))).toEqual({ tacos: 0, taxi: 0 });
  });

  it("covers an expense once its payment counts", () => {
    expect(read(expense("tacos", -150, 1), payment(150, 2))).toEqual({ tacos: 150 });
  });

  it("covers the oldest expenses first", () => {
    expect(
      read(expense("cena", -100, 2, "2026-12-02"), expense("tacos", -150, 1), payment(200, 3)),
    ).toEqual({ tacos: 150, cena: 50 });
  });

  it("goes by the day of the expense, as the list does, and not by when it was written down", () => {
    expect(
      read(expense("today", -100, 1, "2026-12-05"), expense("forgotten", -90, 2), payment(90, 3)),
    ).toEqual({ forgotten: 90, today: 0 });
  });

  it("covers what they lent too when a payment leaves them even", () => {
    expect(read(expense("tacos", -100, 1), expense("taxi", 40, 2), payment(60, 3))).toEqual({
      tacos: 100,
      taxi: 40,
    });
  });

  it("does not mix what they lent with what they owe before that", () => {
    expect(read(expense("tacos", -100, 1), expense("taxi", 40, 2), payment(50, 3))).toEqual({
      tacos: 50,
      taxi: 0,
    });
  });

  it("starts over after being even", () => {
    const before = [expense("tacos", -100, 1), payment(100, 2)];
    expect(read(...before, expense("cena", -80, 3), expense("taxi", 30, 4))).toEqual({
      tacos: 100,
      cena: 0,
      taxi: 0,
    });
  });

  it("covers what they lent with what they are paid back", () => {
    expect(read(expense("renta", 200, 1), payment(-120, 2))).toEqual({ renta: 120 });
  });

  it("leaves what was paid in excess for the next expense", () => {
    expect(read(expense("tacos", -100, 1), payment(130, 2), expense("cena", -50, 3))).toEqual({
      tacos: 100,
      cena: 30,
    });
  });

  it("counts the lines that were left out as what was there before", () => {
    // They are even now, and these lines add up to 50: before them, they owed 50.
    const lines = [expense("tacos", -100, 1), payment(150, 2)];
    expect(Object.fromEntries(coveredParts({ lines, hasMore: true }, 0))).toEqual({ tacos: 100 });
  });

  it("never covers more than the expense, and what is left adds up to the balance", () => {
    const facts = fc.array(
      fc.record({
        pays: fc.boolean(),
        netMinor: fc.integer({ min: -500, max: 500 }).filter((value) => value !== 0),
        day: fc.integer({ min: 1, max: 9 }),
      }),
      { maxLength: 30 },
    );
    fc.assert(
      fc.property(facts, (some) => {
        const lines = some.map(({ pays, netMinor, day }, place) =>
          pays
            ? payment(netMinor, place)
            : expense(`expense-${place}`, netMinor, place, `2026-12-0${day}`),
        );
        const covered = coveredParts({ lines, hasMore: false }, 0);
        const left = lines
          .filter(({ kind }) => kind === "expense")
          .map(({ id, netMinor }) => {
            const part = covered.get(id) ?? NaN;
            expect(part).toBeGreaterThanOrEqual(0);
            expect(part).toBeLessThanOrEqual(Math.abs(netMinor));
            return netMinor - Math.sign(netMinor) * part;
          });

        // The difference is what was paid in excess, which only happens when nothing of that side is left.
        const balance = lines.reduce((sum, { netMinor }) => sum + netMinor, 0);
        const excess = balance - left.reduce((sum, value) => sum + value, 0);
        if (excess > 0) expect(left.every((value) => value >= 0)).toBe(true);
        if (excess < 0) expect(left.every((value) => value <= 0)).toBe(true);
      }),
    );
  });
});
