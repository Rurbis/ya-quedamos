import { describe, expect, it } from "vitest";
import { drawQr } from "./qr";

/** Reads the squares back from the path. */
function darkSquares(path: string): Set<string> {
  const squares = new Set<string>();
  for (const [, x, y, width] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let step = 0; step < Number(width); step++) squares.add(`${Number(x) + step},${y}`);
  }
  return squares;
}

describe("drawQr", () => {
  it("has the margin that readers need and the three corners", async () => {
    const { size, path } = await drawQr("https://yaquedamos.example/amigo/AbCdEfGhIjKlMnOpQr_-12");
    const dark = darkSquares(path);
    const last = size - 1;
    for (const square of dark) {
      const [x = 0, y = 0] = square.split(",").map(Number);
      expect(Math.min(x, y, last - x, last - y), square).toBeGreaterThanOrEqual(4);
    }
    // Each corner has a ring of 7 squares with another of 3 inside, and the fourth has none.
    for (const [x, y] of [
      [4, 4],
      [last - 10, 4],
      [4, last - 10],
    ] as const) {
      for (let step = 0; step < 7; step++) expect(dark.has(`${x + step},${y}`)).toBe(true);
      expect(dark.has(`${x + 1},${y + 1}`)).toBe(false);
      expect(dark.has(`${x + 3},${y + 3}`)).toBe(true);
    }
  });

  it("draws another code for another link", async () => {
    const [one, other] = await Promise.all([
      drawQr("https://a.example"),
      drawQr("https://b.example"),
    ]);
    expect(one?.path).not.toBe(other?.path);
  });
});
