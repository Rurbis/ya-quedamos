import { describe, expect, it } from "vitest";
import { MARK_SIDE, markOf } from "./photo-mark";

/** A photo in grays, by how bright each pixel is. */
function photo(lightAt: (x: number, y: number) => number): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(MARK_SIDE * MARK_SIDE * 4);
  for (let y = 0; y < MARK_SIDE; y++) {
    for (let x = 0; x < MARK_SIDE; x++) {
      const light = lightAt(x, y);
      pixels.set([light, light, light, 255], (y * MARK_SIDE + x) * 4);
    }
  }
  return pixels;
}

const bitsOf = (mark: string) =>
  [...mark].map((digit) => Number.parseInt(digit, 16).toString(2).padStart(4, "0")).join("");

const difference = (one: string, other: string) => {
  const bits = bitsOf(other);
  return [...bitsOf(one)].filter((bit, place) => bit !== bits[place]).length;
};

/** Something like a ticket: paper on a dark table, with lines of text of different lengths. */
const ticket = (x: number, y: number) =>
  x < 58 || x > 203 || y < 11 || y > 238
    ? 60 + x / 8
    : 190 + y / 9 - (y % 21 < 8 && x < 95 + ((y * 7) % 101) ? 90 : 0);

describe("markOf", () => {
  it("is 256 bits, and always the same for the same photo", () => {
    expect(markOf(photo(ticket))).toMatch(/^[0-9a-f]{64}$/);
    expect(markOf(photo(ticket))).toBe(markOf(photo(ticket)));
  });

  it("hardly changes with a darker photo, nor with the noise of saving it again", () => {
    const mark = markOf(photo(ticket));
    expect(difference(markOf(photo((x, y) => ticket(x, y) * 0.6)), mark)).toBeLessThanOrEqual(8);
    const noisy = photo((x, y) => ticket(x, y) + ((x * 7 + y * 13) % 9) - 4);
    expect(difference(markOf(noisy), mark)).toBeLessThanOrEqual(20);
  });

  it("changes with another photo", () => {
    const other = photo((x, y) => ticket(MARK_SIDE - x + 17, MARK_SIDE - y));
    expect(difference(markOf(other), markOf(photo(ticket)))).toBeGreaterThan(40);
  });
});
