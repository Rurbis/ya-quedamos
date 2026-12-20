import * as z from "zod/mini";
import type { Receipt } from "@/lib/receipts/receipt";

/** What a person says that the ticket says: the .json beside its photo. Amounts as printed, e.g. 120.5. */
export const expectedSchema = z.object({
  shop: z.string(),
  /** As "2026-12-19", or null when the ticket has none. */
  date: z.nullable(z.string()),
  total: z.number(),
  /** What each line costs, in any order. */
  items: z.array(z.number()),
  currency: z._default(z.string(), "MXN"),
});

export type ExpectedTicket = z.infer<typeof expectedSchema>;

export type Score = Readonly<{
  shop: boolean;
  date: boolean;
  total: boolean;
  /** From 0 to 1: one that is missing counts the same as one that is not in the ticket. */
  items: number;
}>;

/** "Tacos Don Beto, S.A." → "tacosdonbetosa" */
const plain = (name: string) =>
  name
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** "OXXO" is right for "Oxxo Reforma". */
function isSameShop(read: string | null, expected: string) {
  const [one, other] = [plain(read ?? ""), plain(expected)];
  return one !== "" && other !== "" && (one.includes(other) || other.includes(one));
}

const centavos = (amount: number) => Math.round(amount * 100);

export function scoreReceipt(read: Receipt, expected: ExpectedTicket): Score {
  const left = expected.items.map(centavos);
  let found = 0;
  for (const { amount } of read.items) {
    const place = left.indexOf(centavos(amount));
    if (place === -1) continue;
    left.splice(place, 1);
    found += 1;
  }
  const lines = Math.max(read.items.length, expected.items.length);
  return {
    shop: isSameShop(read.shop, expected.shop),
    date: read.date === expected.date,
    total: read.total !== null && centavos(read.total) === centavos(expected.total),
    items: lines === 0 ? 1 : found / lines,
  };
}

/** How often each field was right, from 0 to 1. A ticket that could not be read counts as all wrong. */
export function average(scores: readonly (Score | null)[]) {
  const mean = (value: (score: Score) => number) =>
    scores.reduce((sum, score) => sum + (score ? value(score) : 0), 0) / scores.length;
  return {
    shop: mean(({ shop }) => Number(shop)),
    date: mean(({ date }) => Number(date)),
    total: mean(({ total }) => Number(total)),
    items: mean(({ items }) => items),
  };
}
