import { allocate } from "./allocate";

export type SharedItem = Readonly<{ amountMinor: number; memberIds: readonly string[] }>;

/** What is shared counts in millionths of a centavo. */
const SCALE = 1_000_000n;

/**
 * Splits a whole ticket in proportion to what each person had, so that taxes, tip and discounts (the
 * difference between the items and the total) follow it. An item with several people is shared in equal
 * parts. Counting fractions of a centavo keeps the extra ones from always going to the same person.
 *
 * `people` is everybody who can take part, in order of arrival. Who had nothing is not in the answer.
 * Mirrors private.split_by_item of the database, which works it out again before saving.
 */
export function splitByItem(
  totalMinor: number,
  items: readonly SharedItem[],
  people: readonly string[],
): ReadonlyMap<string, number> {
  const had = new Map<string, bigint>();
  for (const { amountMinor, memberIds } of items) {
    if (memberIds.length === 0) continue;
    const each = (BigInt(amountMinor) * SCALE) / BigInt(memberIds.length);
    for (const id of memberIds) had.set(id, (had.get(id) ?? 0n) + each);
  }
  const eaters = people.filter((id) => had.has(id));
  if (eaters.length === 0) return new Map();
  const parts = allocate(
    totalMinor,
    eaters.map((id) => had.get(id) ?? 0n),
  );
  return new Map(eaters.map((id, index) => [id, parts[index] ?? 0]));
}
