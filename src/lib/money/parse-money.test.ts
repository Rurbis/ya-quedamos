import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatMoney } from "./format-money";
import { parseMoney } from "./parse-money";

describe("parseMoney", () => {
  it("reads pesos with centavos", () => {
    expect(parseMoney("123.45", "MXN")).toBe(12_345);
  });

  it("reads whole pesos", () => {
    expect(parseMoney("50", "MXN")).toBe(5_000);
  });

  it("pads a single decimal", () => {
    expect(parseMoney("1.5", "MXN")).toBe(150);
  });

  it("accepts thousands separated with commas", () => {
    expect(parseMoney("1,234,567.89", "MXN")).toBe(123_456_789);
  });

  it("accepts a comma as the decimal separator when it cannot be a thousands separator", () => {
    // Phones set to Spain show a comma on the decimal keypad.
    expect(parseMoney("12,5", "MXN")).toBe(1_250);
    expect(parseMoney("12,50", "MXN")).toBe(1_250);
  });

  it("tolerates spaces, a leading $ and a number still being typed", () => {
    expect(parseMoney("  $ 80 ", "MXN")).toBe(8_000);
    expect(parseMoney("80.", "MXN")).toBe(8_000);
    expect(parseMoney(".5", "MXN")).toBe(50);
  });

  it("reads currencies without centavos as whole units", () => {
    expect(parseMoney("1,500", "JPY")).toBe(1_500);
  });

  it("rejects more decimals than the currency has instead of rounding", () => {
    expect(parseMoney("1.999", "MXN")).toBeNull();
    expect(parseMoney("1500.5", "JPY")).toBeNull();
  });

  it("rejects text that is not an amount", () => {
    for (const input of ["", "   ", ".", "abc", "12a", "1.2.3", "1,23,4", "-5", "1e3", "١٢"]) {
      expect(parseMoney(input, "MXN"), JSON.stringify(input)).toBeNull();
    }
  });

  it("rejects amounts too large to store exactly", () => {
    expect(parseMoney("90071992547409.92", "MXN")).toBeNull();
  });

  it("reads back what formatMoney shows", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }), (amountMinor) => {
        expect(parseMoney(formatMoney(amountMinor, "MXN"), "MXN")).toBe(amountMinor);
      }),
    );
  });
});
