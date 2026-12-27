import { nameDayInside } from "@/lib/dates/format-date";
import type { ExpenseDraft } from "@/lib/expenses/draft";
import { FIRST_DAY, MAX_AMOUNT_MINOR, MAX_DESCRIPTION_LENGTH } from "@/lib/expenses/expenses";
import { makeExtras, sumExtras, type Extras } from "@/lib/expenses/extras";
import {
  MAX_ITEMS,
  nameWithUnits,
  newItem,
  sumItems,
  type ExpenseItem,
} from "@/lib/expenses/items";
import { currencyFractionDigits, decimalText, formatMoney } from "@/lib/money/format-money";
import { parseMoney } from "@/lib/money/parse-money";
import { cleanDisplayName } from "@/lib/profile/display-name";
import { isDiscountRepeated, type Receipt } from "./receipt";

/*
 * From what the AI read to a form that somebody has to check. It is never trusted: what does not add up,
 * cannot be or was hard to read comes with a hint, next to where it is fixed.
 */

type Filled = Pick<
  ExpenseDraft,
  "amount" | "description" | "category" | "spentOn" | "items" | "extras"
>;

/** What to check in each part of the form, in plain words. */
export type Hints = Readonly<Partial<Record<keyof Filled, string>>>;

export type ReadExpense = Readonly<{ draft: Filled; hints: Hints }>;

/** An amount as the AI writes it, in minor units. Null when it is not an amount that fits. */
function toMinor(value: number, currency: string): number | null {
  const minor = parseMoney(Math.abs(value).toFixed(currencyFractionDigits(currency)), currency);
  return minor === null || minor > MAX_AMOUNT_MINOR ? null : minor;
}

function readItems(receipt: Receipt, currency: string) {
  const items: ExpenseItem[] = [];
  // Some tickets print their discounts as one more line, with a minus.
  let discountMinor = 0;
  for (const { name, quantity, amount } of receipt.items) {
    const amountMinor = toMinor(amount, currency) ?? 0;
    if (amount < 0) discountMinor += amountMinor;
    else if (amountMinor > 0) {
      const units = Number.isInteger(quantity) && quantity < 100 ? quantity : 1;
      items.push({
        name: nameWithUnits(cleanDisplayName(name) || "Artículo", units),
        amountMinor,
        memberIds: [],
      });
    }
  }
  if (items.length <= MAX_ITEMS) return { items, discountMinor };
  // Those that do not fit go together in the last one, so that the sum stays the same.
  const kept = items.slice(0, MAX_ITEMS - 1);
  const rest = { name: "Otros artículos", memberIds: [] };
  return {
    items: [...kept, { ...rest, amountMinor: sumItems(items.slice(MAX_ITEMS - 1)) }],
    discountMinor,
  };
}

function readExtras(receipt: Receipt, discountMinor: number, currency: string): Extras {
  const read = (value: number) => toMinor(value, currency) ?? 0;
  return makeExtras({
    discount: discountMinor + (isDiscountRepeated(receipt) ? 0 : read(receipt.discount)),
    tip: read(receipt.tip),
    tax: read(receipt.tax_added),
  });
}

type AmountReview = { amountMinor: number | null; hint?: string; isOff?: boolean };

function reviewAmount(
  receipt: Receipt,
  items: readonly ExpenseItem[],
  extras: Extras,
  currency: string,
): AmountReview {
  const money = (value: number) => formatMoney(value, currency);
  const total = receipt.total === null ? null : toMinor(receipt.total, currency);

  const printed = receipt.currency?.toUpperCase() ?? currency;
  if (printed !== currency) {
    return {
      amountMinor: null,
      hint: `El ticket está en ${printed} y este Plan usa ${currency}. Escribe cuánto fue en ${currency}.`,
    };
  }

  const expected = sumItems(items) + sumExtras(extras);
  if (!total) {
    return expected > 0 && expected <= MAX_AMOUNT_MINOR
      ? {
          amountMinor: expected,
          hint: "No se leía el total: esta es la suma de los artículos. Compárala con el ticket.",
        }
      : { amountMinor: null, hint: "No se leía el total. Escríbelo como está en el ticket." };
  }
  // Shops round the total: less than one peso of difference is not a mistake.
  const isOff =
    items.length > 0 && Math.abs(expected - total) >= 10 ** currencyFractionDigits(currency);
  if (isOff) {
    return {
      amountMinor: total,
      isOff,
      hint: `Lo que leímos suma ${money(expected)}, pero el total dice ${money(total)}. Revísalo en el ticket.`,
    };
  }
  return receipt.doubtful.includes("total")
    ? { amountMinor: total, hint: "El total no se leía bien. Compáralo con el ticket." }
    : { amountMinor: total };
}

function reviewDay({ date, doubtful }: Receipt, today: string): { day: string; hint?: string } {
  const isDay =
    date !== null &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    // "2026-02-30" turns into another day.
    new Date(`${date}T00:00:00Z`).toISOString().startsWith(date);
  if (!isDay || date < FIRST_DAY) {
    return { day: today, hint: "No se leía la fecha: pusimos la de hoy." };
  }
  if (date > today) {
    return {
      day: today,
      hint: `El ticket dice que fue ${nameDayInside(date, new Date(`${today}T12:00:00`))}, y ese día aún no llega. Pusimos la de hoy.`,
    };
  }
  const aYearAgo = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
  if (date < aYearAgo) return { day: date, hint: "Es de hace más de un año. Revisa que sea esa." };
  return doubtful.includes("date")
    ? { day: date, hint: "La fecha no se leía bien. Compárala con el ticket." }
    : { day: date };
}

/** The expense that a ticket describes, in the currency of the Plan, and what to check in it. */
export function reviewReceipt(receipt: Receipt, currency: string, today: string): ReadExpense {
  const { items, discountMinor } = readItems(receipt, currency);
  const extras = readExtras(receipt, discountMinor, currency);
  const amount = reviewAmount(receipt, items, extras, currency);
  const { day, hint: dayHint } = reviewDay(receipt, today);
  const shop = [...cleanDisplayName(receipt.shop ?? "")].slice(0, MAX_DESCRIPTION_LENGTH).join("");

  const hints: { -readonly [field in keyof Hints]: string } = {};
  if (amount.hint) hints.amount = amount.hint;
  if (dayHint) hints.spentOn = dayHint;
  if (shop !== "" && receipt.doubtful.includes("shop")) {
    hints.description = "El nombre del lugar no se leía bien.";
  }
  if (items.length > 0 && (amount.isOff || receipt.doubtful.includes("items"))) {
    hints.items = "Revisa los artículos y sus precios.";
  }

  return {
    draft: {
      amount: amount.amountMinor === null ? "" : decimalText(amount.amountMinor, currency),
      description: shop.trim(),
      category: receipt.category,
      spentOn: day,
      items: items.map(newItem),
      extras,
    },
    hints,
  };
}
