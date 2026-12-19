import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { currencyFractionDigits, currencySymbol, decimalText, formatMoney } from "./format-money";
import { parseMoney } from "./parse-money";

// es-MX separates a currency code from the number with a no-break space, so it never wraps alone.
const NBSP = String.fromCodePoint(0xa0);

describe("formatMoney", () => {
  it("formats pesos from centavos", () => {
    expect(formatMoney(12_345, "MXN")).toBe("$123.45");
  });

  it("formats zero with its decimals", () => {
    expect(formatMoney(0, "MXN")).toBe("$0.00");
  });

  it("keeps trailing zeros in the centavos", () => {
    expect(formatMoney(5_000, "MXN")).toBe("$50.00");
    expect(formatMoney(7, "MXN")).toBe("$0.07");
  });

  it("puts the minus sign before the currency symbol", () => {
    expect(formatMoney(-23_050, "MXN")).toBe("-$230.50");
  });

  it("groups thousands and millions with commas", () => {
    expect(formatMoney(123_456_789, "MXN")).toBe("$1,234,567.89");
  });

  it("shows the code for foreign currencies, as Mexican Spanish does", () => {
    expect(formatMoney(1_999, "USD")).toBe(`USD${NBSP}19.99`);
    expect(formatMoney(250_000, "EUR")).toBe(`EUR${NBSP}2,500.00`);
  });

  it("formats currencies without centavos from whole units", () => {
    expect(formatMoney(1_500, "JPY")).toBe(`JPY${NBSP}1,500`);
  });

  it("is exact even at the largest safe amount", () => {
    // Dividing by 100 as a float would print .90 here.
    expect(formatMoney(Number.MAX_SAFE_INTEGER, "MXN")).toBe("$90,071,992,547,409.91");
    expect(formatMoney(-Number.MAX_SAFE_INTEGER, "MXN")).toBe("-$90,071,992,547,409.91");
  });

  it("round-trips every amount back to the same centavos", () => {
    fc.assert(
      fc.property(fc.maxSafeInteger(), (amountMinor) => {
        const digitsOnly = formatMoney(amountMinor, "MXN").replace(/[^\d-]/g, "");
        expect(BigInt(digitsOnly)).toBe(BigInt(amountMinor));
      }),
    );
  });

  it("rejects amounts that are not whole centavos", () => {
    expect(() => formatMoney(10.5, "MXN")).toThrow(RangeError);
    expect(() => formatMoney(Number.NaN, "MXN")).toThrow(RangeError);
    expect(() => formatMoney(Number.MAX_SAFE_INTEGER + 1, "MXN")).toThrow(RangeError);
  });

  it("rejects a malformed currency code", () => {
    expect(() => formatMoney(100, "PESOS")).toThrow(RangeError);
  });
});

describe("currencySymbol", () => {
  it("uses the symbol for pesos and the code for other currencies, as es-MX does", () => {
    expect(currencySymbol("MXN")).toBe("$");
    expect(currencySymbol("USD")).toBe("USD");
  });
});

describe("currencyFractionDigits", () => {
  it("knows how many decimals each currency uses", () => {
    expect(currencyFractionDigits("MXN")).toBe(2);
    expect(currencyFractionDigits("USD")).toBe(2);
    expect(currencyFractionDigits("JPY")).toBe(0);
  });
});

describe("decimalText", () => {
  it("writes an amount as a person would", () => {
    expect(decimalText(12_050, "MXN")).toBe("120.50");
    expect(decimalText(12_000, "MXN")).toBe("120");
    expect(decimalText(5, "MXN")).toBe("0.05");
    expect(decimalText(500, "JPY")).toBe("500");
    expect(decimalText(-150, "MXN")).toBe("-1.50");
  });

  it("is read back as the same amount", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: Number.MAX_SAFE_INTEGER }),
        fc.constantFrom("MXN", "USD", "JPY"),
        (amountMinor, currency) => {
          expect(parseMoney(decimalText(amountMinor, currency), currency)).toBe(amountMinor);
        },
      ),
    );
  });
});
