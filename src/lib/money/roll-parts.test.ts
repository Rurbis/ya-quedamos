import { describe, expect, it } from "vitest";
import { formatMoney } from "./format-money";
import { rollParts } from "./roll-parts";

const join = (formatted: string) =>
  rollParts(formatted)
    .map((part) => (part.kind === "digit" ? String(part.digit) : part.text))
    .join("");

describe("rollParts", () => {
  it("separates digits from symbols and numbers digits from the right", () => {
    expect(rollParts("$12.5")).toEqual([
      { kind: "text", place: 3, text: "$" },
      { kind: "digit", place: 2, digit: 1 },
      { kind: "digit", place: 1, digit: 2 },
      { kind: "text", place: 1, text: "." },
      { kind: "digit", place: 0, digit: 5 },
    ]);
  });

  it("keeps a currency code and its space together", () => {
    const [code] = rollParts(formatMoney(1_999, "USD"));
    expect(code).toEqual({ kind: "text", place: 4, text: `USD${String.fromCodePoint(0xa0)}` });
  });

  it("never loses or reorders a character", () => {
    for (const amount of [0, 5, 125_000, 9_876_543_210_99]) {
      const formatted = formatMoney(amount, "MXN");
      expect(join(formatted)).toBe(formatted);
    }
  });

  it("gives every part of an amount its own identity", () => {
    const keys = rollParts(formatMoney(9_876_543_210_99, "MXN")).map(
      (part) => `${part.kind}-${part.place}`,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("returns nothing for an empty text", () => {
    expect(rollParts("")).toEqual([]);
  });
});
