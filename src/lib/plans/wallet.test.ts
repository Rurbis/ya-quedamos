import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { easeStep, placeCards, settleOn, WALLET_REACH, type Wallet } from "./wallet";

const wallet: Wallet = {
  heights: [290, ...Array.from({ length: 19 }, () => 240)],
  gap: 10,
  stage: 700,
};
/** How much shows of each card: up to the next one, or up to the end of the stage. */
const visible = (place: (index: number) => number, count: number) =>
  Array.from({ length: count }, (_, index) => {
    const end = index + 1 < count ? Math.min(place(index + 1), wallet.stage) : wallet.stage;
    return Math.max(end - Math.min(place(index), wallet.stage), 0);
  });

describe("placeCards", () => {
  it("shows one card whole and less and less of the others", () => {
    const parts = visible(placeCards(wallet, 10), 20);
    expect(parts[10]).toBeCloseTo(250);
    for (let step = 1; step < WALLET_REACH - 1; step += 1) {
      for (const side of [-1, 1]) {
        const near = parts[10 + side * step] ?? 0;
        expect(near).toBeGreaterThan(parts[10 + side * (step + 1)] ?? 0);
      }
    }
    // The nearest ones show enough to read their name and to touch them.
    expect(parts[9]).toBeGreaterThan(44);
    expect(parts[11]).toBeGreaterThan(44);
    expect(parts[1]).toBe(0);
    expect(parts[19]).toBe(0);
  });

  it("fills the stage, also at the ends of the list", () => {
    for (const whole of [0, 1, 5, 18, 19]) {
      const place = placeCards(wallet, whole);
      expect(place(0)).toBe(0);
      const parts = visible(place, 20);
      expect(parts.reduce((total, part) => total + part, 0)).toBeCloseTo(700);
      // Nothing covers the whole one nor pushes it out.
      expect(place(whole) + (wallet.heights[whole] ?? 0)).toBeLessThanOrEqual(700.001);
    }
  });

  it("never puts a card over the one after it, nor jumps while it moves", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 180, max: 320 }), { minLength: 1, maxLength: 30 }),
        fc.integer({ min: 420, max: 1_200 }),
        fc.double({ min: -1, max: 31, noNaN: true }),
        (heights, stage, position) => {
          const cards = { heights, gap: 10, stage };
          const place = placeCards(cards, position);
          const next = placeCards(cards, position + 0.001);
          for (let index = 0; index < heights.length; index += 1) {
            if (index > 0) expect(place(index)).toBeGreaterThanOrEqual(place(index - 1) - 1e-6);
            expect(Math.abs(next(index) - place(index))).toBeLessThan(5);
          }
        },
      ),
    );
  });

  it("does not stretch what is left when there are few cards", () => {
    const place = placeCards({ heights: [290, 240], gap: 10, stage: 700 }, 0);
    expect([place(0), place(1)]).toEqual([0, 300]);
  });
});

describe("easeStep", () => {
  it("rests at both ends", () => {
    expect([0, 0.1, 0.5, 0.9, 1].map(easeStep)).toEqual([0, 0, 0.5, 1, 1]);
  });
});

describe("settleOn", () => {
  it("goes on the way that it was going", () => {
    expect(settleOn(3.2, 1)).toBe(4);
    expect(settleOn(3.8, -1)).toBe(3);
    expect(settleOn(3.4, 0)).toBe(3);
  });

  it("does not pass a card that it had just reached", () => {
    expect(settleOn(3.05, 1)).toBe(3);
    expect(settleOn(2.95, -1)).toBe(3);
  });

  it("leaves alone what is already on a card", () => {
    expect(settleOn(3, 1)).toBeNull();
    expect(settleOn(3.01, 1)).toBeNull();
  });
});
