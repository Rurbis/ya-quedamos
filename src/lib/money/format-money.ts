/**
 * Display formatting for money stored in minor units (ADR-0002). Formatting is the last step and the
 * only one that knows about decimals.
 *
 * The amount reaches Intl as an exact decimal string, never as a float, so even the largest safe
 * amount prints exactly. Intl.NumberFormat.format accepts numeric strings as exact decimals:
 * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/format#using_format_with_a_string
 */

const LOCALE = "es-MX";

const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(currency: string): Intl.NumberFormat {
  let formatter = formatters.get(currency);
  if (!formatter) {
    // Throws RangeError for a malformed ISO 4217 code.
    formatter = new Intl.NumberFormat(LOCALE, { style: "currency", currency });
    formatters.set(currency, formatter);
  }
  return formatter;
}

/** Decimals the currency uses (MXN 2, JPY 0), as Intl reports from ISO 4217 data. */
export function currencyFractionDigits(currency: string): number {
  // Always present for style "currency"; the type is optional only because compact notation can omit it.
  return formatterFor(currency).resolvedOptions().maximumFractionDigits ?? 2;
}

/** What es-MX prints for the currency: "$" for MXN, the code for others ("USD"). For amount inputs. */
export function currencySymbol(currency: string): string {
  return formatterFor(currency)
    .formatToParts(0)
    .filter((part) => part.type === "currency")
    .map((part) => part.value)
    .join("");
}

/**
 * formatMoney(12_345, "MXN") → "$123.45"
 * formatMoney(-23_050, "MXN") → "-$230.50"
 * formatMoney(1_999, "USD") → "USD 19.99" (with a no-break space)
 */
export function formatMoney(amountMinor: number, currency: string): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError("amountMinor must be a safe integer number of minor units");
  }
  const formatter = formatterFor(currency);
  const digits = currencyFractionDigits(currency);

  const sign = amountMinor < 0 ? "-" : "";
  const units = Math.abs(amountMinor)
    .toString()
    .padStart(digits + 1, "0");
  const decimal =
    digits === 0 ? `${sign}${units}` : `${sign}${units.slice(0, -digits)}.${units.slice(-digits)}`;

  return formatter.format(decimal as Intl.StringNumericLiteral);
}
