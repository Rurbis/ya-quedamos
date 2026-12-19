import type { Plan } from "./plans";

export type CurrencyTotal = {
  currency: string;
  /** What others owe the person, adding up the Plans where they are ahead. */
  owedMinor: number;
  /** What the person owes, as a positive number, adding up the Plans where they are behind. */
  owingMinor: number;
  /** Names of the Plans where they owe. */
  owingIn: string[];
};

/**
 * How the person stands across their open Plans, one total per currency: amounts in different
 * currencies are never added together. The currency of most of their Plans comes first.
 */
export function summarizePlans(plans: readonly Plan[]): CurrencyTotal[] {
  const totals = new Map<string, CurrencyTotal & { plans: number }>();
  for (const { currency, me, name, isArchived } of plans) {
    if (isArchived) continue;
    const total = totals.get(currency) ?? {
      currency,
      owedMinor: 0,
      owingMinor: 0,
      owingIn: [],
      plans: 0,
    };
    totals.set(currency, total);
    total.plans += 1;
    if (me.balanceMinor > 0) total.owedMinor += me.balanceMinor;
    if (me.balanceMinor < 0) {
      total.owingMinor -= me.balanceMinor;
      total.owingIn.push(name);
    }
  }
  return [...totals.values()]
    .sort((a, b) => b.plans - a.plans)
    .map(({ currency, owedMinor, owingMinor, owingIn }) => ({
      currency,
      owedMinor,
      owingMinor,
      owingIn,
    }));
}
