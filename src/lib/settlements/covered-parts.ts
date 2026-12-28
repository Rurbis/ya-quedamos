import type { Account, AccountLine } from "./settlements";

const add = (lines: readonly AccountLine[]) => lines.reduce((sum, line) => sum + line.netMinor, 0);

/**
 * How much of each expense the payments already cover for one person: what they paid of what they owed, or
 * what they were paid of what they lent.
 *
 * A payment is for what two people owe each other in all, not for one expense, so this only decides what
 * the list says; the balances do not come from here (SPEC-balances §3). A payment that leaves the person
 * even covers everything before it. After that one, payments cover the oldest expenses first.
 */
export function coveredParts(
  { lines, hasMore }: Account,
  /** Their balance now: whatever these lines do not add up to comes from the ones that were left out. */
  balanceMinor: number,
): ReadonlyMap<string, number> {
  const inOrder = lines.toSorted((a, b) => Date.parse(a.at) - Date.parse(b.at));
  let balance = hasMore ? balanceMinor - add(lines) : 0;
  let settled = 0;
  inOrder.forEach((line, place) => {
    balance += line.netMinor;
    if (line.kind === "settlement" && balance === 0) settled = place + 1;
  });

  const since = inOrder.slice(settled);
  const payments = since.filter(({ kind }) => kind === "settlement");
  let paid = add(payments.filter(({ netMinor }) => netMinor > 0));
  let received = 0 - add(payments.filter(({ netMinor }) => netMinor < 0));

  const covered = new Map<string, number>();
  for (const { kind, id, netMinor } of inOrder.slice(0, settled)) {
    if (kind === "expense") covered.set(id, Math.abs(netMinor));
  }
  // As on the list: by the day of the expense, not by when it was written down.
  for (const { kind, id, netMinor } of since.toSorted((a, b) => a.day.localeCompare(b.day))) {
    if (kind !== "expense") continue;
    if (netMinor < 0) {
      const part = Math.min(paid, -netMinor);
      paid -= part;
      covered.set(id, part);
    } else {
      const part = Math.min(received, netMinor);
      received -= part;
      covered.set(id, part);
    }
  }
  return covered;
}
