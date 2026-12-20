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
