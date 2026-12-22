import { describe, expect, it } from "vitest";
import { PAGE_ROWS, everyPage } from "./every-page";

/** A table with `size` rows that answers by pages, and the pages it was asked for. */
function table(size: number) {
  const asked: [number, number][] = [];
  const rows = Array.from({ length: size }, (_, index) => index);
  const askPage = (from: number, to: number) => {
    asked.push([from, to]);
    return Promise.resolve(rows.slice(from, to + 1));
  };
  return { askPage, asked };
}

describe("everyPage", () => {
  it("asks once when everything fits in one page", async () => {
    const { askPage, asked } = table(3);
    expect(await everyPage(askPage)).toEqual([0, 1, 2]);
    expect(asked).toEqual([[0, PAGE_ROWS - 1]]);
  });

  it("keeps asking until a page comes back short", async () => {
    const { askPage, asked } = table(2 * PAGE_ROWS + 5);
    const rows = await everyPage(askPage);
    expect(rows).toHaveLength(2 * PAGE_ROWS + 5);
    expect(rows.at(-1)).toBe(2 * PAGE_ROWS + 4);
    expect(asked).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("asks for one more page when the last one is exactly full", async () => {
    const { askPage, asked } = table(PAGE_ROWS);
    expect(await everyPage(askPage)).toHaveLength(PAGE_ROWS);
    expect(asked).toHaveLength(2);
  });

  it("passes on what went wrong", async () => {
    await expect(everyPage(() => Promise.reject(new Error("Failed to fetch")))).rejects.toThrow(
      "Failed to fetch",
    );
  });
});
