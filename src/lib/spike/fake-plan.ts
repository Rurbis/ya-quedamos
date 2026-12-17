import { allocate } from "@/lib/money/allocate";

// Spike only (SPEC-foundation §5): fake data that makes the panel page do realistic
// server work — 100 expenses, equal splits with allocate() and net balances.

export type FakeExpense = {
  id: number;
  description: string;
  date: string;
  amountMinor: number;
  paidBy: string;
  sharesMinor: number[];
};

export type FakeBalance = {
  member: string;
  paidMinor: number;
  owedMinor: number;
  netMinor: number;
};

export type FakePlan = {
  members: readonly string[];
  expenses: FakeExpense[];
  totalMinor: number;
  balances: FakeBalance[];
};

const MEMBERS = ["Ana", "Beto", "Caro", "Dani", "Eli"] as const;
const ITEMS = [
  "Tacos al pastor",
  "Gasolina",
  "Súper",
  "Renta de la cabaña",
  "Cervezas",
  "Uber al aeropuerto",
  "Boletos del concierto",
  "Pizza",
  "Café",
  "Hielo y botanas",
] as const;

// Small deterministic PRNG (mulberry32) so every request renders the same plan.
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function buildFakePlan(count: number): FakePlan {
  const random = seededRandom(42);
  const weights = MEMBERS.map(() => 1);
  const start = Date.UTC(2026, 10, 1);

  const expenses: FakeExpense[] = Array.from({ length: count }, (_, index) => {
    const amountMinor = 5_000 + Math.floor(random() * 250_000);
    const paidBy = MEMBERS[Math.floor(random() * MEMBERS.length)] ?? MEMBERS[0];
    const item = ITEMS[Math.floor(random() * ITEMS.length)] ?? ITEMS[0];
    return {
      id: index + 1,
      description: `${item} #${index + 1}`,
      date: new Date(start + index * 7 * 3_600_000).toISOString(),
      amountMinor,
      paidBy,
      sharesMinor: allocate(amountMinor, weights),
    };
  });

  const balances: FakeBalance[] = MEMBERS.map((member, memberIndex) => {
    let paidMinor = 0;
    let owedMinor = 0;
    for (const expense of expenses) {
      if (expense.paidBy === member) paidMinor += expense.amountMinor;
      owedMinor += expense.sharesMinor[memberIndex] ?? 0;
    }
    return { member, paidMinor, owedMinor, netMinor: paidMinor - owedMinor };
  });

  const totalMinor = expenses.reduce((sum, expense) => sum + expense.amountMinor, 0);
  return { members: MEMBERS, expenses, totalMinor, balances };
}
