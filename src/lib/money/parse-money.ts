import { currencyFractionDigits } from "./format-money";

/** "1,234,567.89": commas only as thousands separators, optional dot decimals. */
const GROUPED = /^(\d{1,3}(?:,\d{3})+)(?:\.(\d*))?$/;
/** "1234.5", "80.", ".5": plain digits with an optional dot. */
const PLAIN = /^(\d+)?(?:\.(\d*))?$/;
/** "12,5": a comma that cannot be a thousands separator is the decimal separator. */
const COMMA_DECIMAL = /^(\d+),(\d{1,2})$/;

/**
 * Reads an amount typed by a person into minor units (ADR-0002), or null when it is not a valid
 * amount for the currency. Never rounds: more decimals than the currency has is an error the form
 * should show, not a silent change of the amount. Only string and integer math; no floats.
 *
 * parseMoney("1,234.50", "MXN") → 123450
 * parseMoney("12,5", "MXN") → 1250
 * parseMoney("1.999", "MXN") → null
 */
export function parseMoney(input: string, currency: string): number | null {
  const text = input.replace(/\s/g, "").replace(/^\$/, "");
  const match = GROUPED.exec(text) ?? PLAIN.exec(text) ?? COMMA_DECIMAL.exec(text);
  if (!match) return null;

  const whole = (match[1] ?? "").replace(/,/g, "");
  const fraction = match[2] ?? "";
  if (whole === "" && fraction === "") return null;

  const digits = currencyFractionDigits(currency);
  if (fraction.length > digits) return null;

  const amountMinor = Number(`${whole}${fraction.padEnd(digits, "0")}`);
  return Number.isSafeInteger(amountMinor) ? amountMinor : null;
}
