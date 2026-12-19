export type Balance = { id: string; balanceMinor: number };

/** "from" pays "to". */
export type Transfer = { from: string; to: string; amountMinor: number };

/**
 * The payments that leave everybody even (SPEC.md §4.5): whoever owes the most pays whoever is owed the
 * most, and so on. Each payment settles at least one of the two, so n people need n − 1 at most. Ties
 * follow the order given, so everybody sees the same payments.
 */
export function settleUp(balances: readonly Balance[]): Transfer[] {
  if (balances.reduce((sum, { balanceMinor }) => sum + balanceMinor, 0) !== 0) {
    throw new RangeError("balances must add up to zero");
  }
  const open = balances.map(({ id, balanceMinor }) => ({ id, left: balanceMinor }));
  const transfers: Transfer[] = [];
  if (open.length === 0) return transfers;
  for (;;) {
    const debtor = open.reduce((lowest, person) => (person.left < lowest.left ? person : lowest));
    const creditor = open.reduce((most, person) => (person.left > most.left ? person : most));
    const amountMinor = Math.min(-debtor.left, creditor.left);
    if (amountMinor <= 0) return transfers;
    transfers.push({ from: debtor.id, to: creditor.id, amountMinor });
    debtor.left += amountMinor;
    creditor.left -= amountMinor;
  }
}
