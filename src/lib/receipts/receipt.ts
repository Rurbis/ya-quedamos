import * as z from "zod/mini";
import { CATEGORY_IDS } from "@/lib/expenses/categories";

/** What can be hard to read in a ticket. */
export const DOUBTS = ["shop", "date", "items", "total"] as const;

/**
 * What the AI says that a ticket says. Amounts are in the currency as they are printed, e.g. 120.5: the
 * only place in the app where money is not in minor units, until reviewReceipt() reads it (ADR-0002).
 */
export const receiptSchema = z.object({
  /** False for a photo of anything else. */
  is_receipt: z.boolean(),
  shop: z.nullable(z.string()),
  /** As "2026-12-19". */
  date: z.nullable(z.string()),
  /** ISO 4217. */
  currency: z.nullable(z.string()),
  /** `amount` is what the whole line costs, not each unit. */
  items: z.array(z.object({ name: z.string(), quantity: z.number(), amount: z.number() })),
  /** Only the taxes that are added to the prices: in Mexico they are usually included. */
  tax_added: z.number(),
  tip: z.number(),
  discount: z.number(),
  total: z.nullable(z.number()),
  category: z.enum(CATEGORY_IDS),
  /** What could not be read well. */
  doubtful: z.array(z.enum(DOUBTS)),
});

export type Receipt = z.infer<typeof receiptSchema>;

const cents = (value: number) => Math.round(value * 100);

/**
 * Shops print what was saved twice: next to what it was, and again at the end ("USTED AHORRÓ"). When both
 * are the same amount it is the same discount, already in the lines.
 */
export function isDiscountRepeated({ items, discount }: Pick<Receipt, "items" | "discount">) {
  const inLines = items.reduce((sum, { amount }) => sum + Math.max(0, -cents(amount)), 0);
  return inLines > 0 && inLines === cents(discount);
}

/**
 * What the lines of a ticket add up to, next to its total. They are off when a line is missing, repeated
 * or misread, or the total is: shops round it, but by less than one. Null without both to compare.
 */
export function compareWithTotal(receipt: Receipt) {
  const { items, tax_added, tip, total } = receipt;
  if (total === null || items.length === 0) return null;
  const discount = isDiscountRepeated(receipt) ? 0 : receipt.discount;
  const lines = items.reduce((sum, { amount }) => sum + cents(amount), 0);
  const sum = (lines + cents(tax_added) + cents(tip) - cents(discount)) / 100;
  return { sum, total, isOff: Math.abs(cents(sum) - cents(total)) >= 100 };
}
