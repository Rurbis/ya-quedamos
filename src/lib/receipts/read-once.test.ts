import { describe, expect, it, vi } from "vitest";
import { readOnce, stopReading } from "./read-once";
import type { ReadExpense } from "./review";

const expense = (description: string): ReadExpense => ({
  draft: {
    amount: "10",
    description,
    category: "food",
    spentOn: "2026-12-18",
    items: [],
    extras: {},
  },
  hints: {},
});

describe("readOnce", () => {
  it("spends one reading for each photo", async () => {
    const ask = vi.fn(async () => expense("Tacos"));
    const [first, second] = await Promise.all([readOnce("one", ask), readOnce("one", ask)]);
    expect(first).toBe(second);
    expect(await readOnce("one", ask)).toBe(first);
    expect(ask).toHaveBeenCalledTimes(1);

    expect(await readOnce("two", async () => expense("Súper"))).toEqual(expense("Súper"));
  });

  it("tries again after a failure", async () => {
    const busy = async () => Promise.reject(new Error("scan_busy"));
    await expect(readOnce("three", busy)).rejects.toThrow("scan_busy");
    expect(await readOnce("three", async () => expense("Tacos"))).toEqual(expense("Tacos"));
  });

  it("stops the one that nobody wants", async () => {
    const slow = readOnce(
      "four",
      (signal) =>
        new Promise((_, reject) => {
          signal.addEventListener("abort", () => reject(new Error("stopped")));
        }),
    );
    stopReading("four");
    // Asked for again right away: the end of the first one must not take this one with it.
    const again = readOnce("four", async () => expense("Tacos"));
    await expect(slow).rejects.toThrow("stopped");
    expect(await readOnce("four", async () => expense("Otro"))).toBe(await again);
    stopReading("never asked for");
  });
});
