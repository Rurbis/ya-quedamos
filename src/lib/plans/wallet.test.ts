import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lastPosition, placeCards, settleOn, WALLET_REACH, type Wallet } from "./wallet";

const wallet: Wallet = { height: 144, gap: 12, lead: 280, stage: 704 };
const COUNT = 30;

/** How much shows of each card: up to the next one, or up to the end of the stage. */
const visible = (place: (index: number) => number) =>
  Array.from({ length: COUNT }, (_, index) => {
    const end = index + 1 < COUNT ? Math.min(place(index + 1), wallet.stage) : wallet.stage;
    return Math.max(end - Math.min(place(index), wallet.stage), 0);
  });

describe("placeCards", () => {
  it("puts the chosen card always in the same place, and whole", () => {
    for (const middle of [0, 1, 2, 15, COUNT - 2]) {
      const place = placeCards(wallet, middle);
      expect(place(middle)).toBeCloseTo(wallet.lead);
      expect(place(middle + 1) - place(middle)).toBeCloseTo(wallet.height + wallet.gap);
    }
  });

  it("starts higher when the first card cannot be in the middle, and gets there soon", () => {
    const short = { ...wallet, start: wallet.lead - 60 };
    const middleAt = (position: number) => placeCards(short, position)(position);
    expect(middleAt(0)).toBeCloseTo(short.start);
    expect(middleAt(1)).toBeGreaterThan(middleAt(0));
    for (const position of [2, 3, 15]) expect(middleAt(position)).toBeCloseTo(wallet.lead);

    // The cards that come always go up, although the middle goes down.
    for (let position = 0; position < 2; position += 0.05) {
      const now = placeCards(short, position);
      const next = placeCards(short, position + 0.05);
      const coming = Math.floor(position + 0.001) + 1;
      expect(now(coming) - next(coming)).toBeGreaterThan(0);
    }
  });

  it("shows less of the others the farther they are", () => {
    const parts = visible(placeCards(wallet, 15));
    for (let step = 1; step < WALLET_REACH - 1; step += 1) {
      for (const side of [-1, 1]) {
        const near = parts[15 + side * step] ?? 0;
        expect(near).toBeGreaterThan(parts[15 + side * (step + 1)] ?? 0);
      }
    }
    // The nearest ones show enough to read their name and to touch them.
    expect(parts[14]).toBeGreaterThan(44);
    expect(parts[16]).toBeGreaterThan(44);
    expect(parts[5]).toBe(0);
    expect(parts[25]).toBe(0);
    // Between all of them they fill the stage.
    expect(parts.reduce((total, part) => total + part, 0)).toBeCloseTo(wallet.stage);
  });

  it("shows the last card whole under the one in the middle", () => {
    const place = placeCards(wallet, lastPosition(COUNT));
    expect(place(COUNT - 1)).toBeCloseTo(wallet.lead + wallet.height + wallet.gap);
    expect(place(COUNT - 1) + wallet.height).toBeLessThanOrEqual(wallet.stage);
  });

  it("follows the scroll without stopping at any card", () => {
    // Around the middle, what a card moves for each bit of scroll never drops to a crawl.
    const step = wallet.height + wallet.gap;
    for (let position = 10; position < 12; position += 0.05) {
      const now = placeCards(wallet, position);
      const next = placeCards(wallet, position + 0.05);
      const coming = Math.ceil(position + 0.001);
      const moved = (now(coming) - next(coming)) / 0.05;
      expect(moved).toBeGreaterThan(step * 0.6);
      expect(moved).toBeLessThan(step * 1.4);
    }
  });

  it("never puts a card over the one after it, nor jumps while it moves", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: 320 }),
        fc.integer({ min: 420, max: 1_400 }),
        fc.double({ min: 0.2, max: 0.5, noNaN: true }),
        fc.double({ min: -1, max: 31, noNaN: true }),
        (height, stage, part, position) => {
          const cards = { height, gap: 10, lead: stage * part, stage };
          const place = placeCards(cards, position);
          const next = placeCards(cards, position + 0.001);
          for (let index = 0; index < COUNT; index += 1) {
            if (index > 0) expect(place(index)).toBeGreaterThanOrEqual(place(index - 1) - 1e-6);
            expect(Math.abs(next(index) - place(index))).toBeLessThan(3);
          }
        },
      ),
    );
  });
});

describe("settleOn", () => {
  it("ends the way it was going", () => {
    expect(settleOn(3.25, 1)).toBe(4);
    expect(settleOn(3.75, -1)).toBe(3);
    expect(settleOn(3.4, 0)).toBe(3);
  });

  it("goes back when it was barely a touch", () => {
    expect(settleOn(3.1, 1)).toBe(3);
    expect(settleOn(2.9, -1)).toBe(3);
  });

  it("leaves alone what is already on a card", () => {
    expect(settleOn(3, 1)).toBeNull();
    expect(settleOn(3.005, 1)).toBeNull();
  });
});

describe("lastPosition", () => {
  it("is the card before the last one", () => {
    expect([1, 2, 3, 40].map(lastPosition)).toEqual([0, 0, 1, 38]);
  });
});
