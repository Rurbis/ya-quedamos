import { describe, expect, it } from "vitest";
import { isSwipe, swipeLean, swipeOffset, swipeStep } from "./swipe";

describe("whether a finger is changing section", () => {
  it("waits until it has moved enough to know", () => {
    expect(isSwipe(0, 0)).toBeNull();
    expect(isSwipe(-7, 4)).toBeNull();
  });

  it("only takes what goes clearly sideways", () => {
    expect(isSwipe(-20, 3)).toBe(true);
    expect(isSwipe(20, -8)).toBe(true);
    expect(isSwipe(14, 12)).toBe(false);
    expect(isSwipe(2, -30)).toBe(false);
  });
});

describe("where it goes when the finger leaves", () => {
  const width = 360;

  it("to the next one with the finger to the left, and to the one before to the right", () => {
    expect(swipeStep({ dx: -150, speed: 0, width })).toBe(1);
    expect(swipeStep({ dx: 150, speed: 0, width })).toBe(-1);
  });

  it("stays with a short and slow one", () => {
    expect(swipeStep({ dx: -90, speed: -0.1, width })).toBe(0);
    expect(swipeStep({ dx: 0, speed: 0, width })).toBe(0);
  });

  it("goes with a short but quick one, unless it was a tremble", () => {
    expect(swipeStep({ dx: -40, speed: -0.8, width })).toBe(1);
    expect(swipeStep({ dx: 40, speed: 0.8, width })).toBe(-1);
    expect(swipeStep({ dx: -12, speed: -0.8, width })).toBe(0);
  });

  it("stays when the finger turns back at the end", () => {
    expect(swipeStep({ dx: -200, speed: 0.6, width })).toBe(0);
    expect(swipeStep({ dx: 200, speed: -0.6, width })).toBe(0);
  });
});

it("the content follows the finger, and hardly gives where there is nothing else", () => {
  expect(swipeOffset(-100, true)).toBeCloseTo(-60);
  expect(Math.abs(swipeOffset(-100, false))).toBeLessThan(20);
});

it("the thumb leans to the side of the next section, and only a little", () => {
  expect(swipeLean(-50, 360)).toBeGreaterThan(0);
  expect(swipeLean(50, 360)).toBeLessThan(0);
  expect(swipeLean(-300, 360)).toBeCloseTo(0.12);
});
