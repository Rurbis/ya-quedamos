import { allocate } from "@/lib/money/allocate";

/**
 * The accounts of the sample Plan, "Viaje a la playa": fake people, real math. Pure functions, so the
 * numbers on the sample screens always add up.
 */

export const CURRENCY = "MXN";

export const YOU = { name: "Tú", colorIndex: 3 } as const;

export const FRIENDS = [
  { id: "luis", name: "Luis Pérez", colorIndex: 1 },
  { id: "sofia", name: "Sofía Ruiz", colorIndex: 2 },
  { id: "ana", name: "Ana García", colorIndex: 0 },
  { id: "diego", name: "Diego Mora", colorIndex: 5 },
  { id: "mariana", name: "Mariana Ochoa", colorIndex: 4 },
] as const;

export type FriendId = (typeof FRIENDS)[number]["id"];
export type CategoryId = "food" | "groceries" | "transport" | "coffee" | "lodging";

export const MEMBER_COUNT = FRIENDS.length + 1;

export type DemoExpense = {
  id: string;
  day: "Hoy" | "Ayer";
  title: string;
  category: CategoryId;
  paidBy: string;
  amountMinor: number;
  /** What it did to you. Positive: you lent it. Negative: you owe it. */
  yourShareMinor: number;
};

export type DemoPlan = {
  /** What each friend owes you. */
  debts: Readonly<Record<FriendId, number>>;
  /** Luis says he paid: waiting for your answer, confirmed, or settled some other way. */
  luisPayment: "awaiting" | "confirmed" | "none";
  expenses: readonly DemoExpense[];
  /** The expense that was just added, so its row can drop into place. */
  freshId: string | null;
};

export const LUIS_PAYMENT = 48_000;

export const INITIAL_PLAN: DemoPlan = {
  debts: { luis: 48_000, sofia: 77_000, ana: 0, diego: 0, mariana: 0 },
  luisPayment: "awaiting",
  expenses: [
    {
      id: "tacos",
      day: "Hoy",
      title: "Tacos al pastor",
      category: "food",
      paidBy: "Pagó Ana",
      amountMinor: 48_000,
      yourShareMinor: -8_000,
    },
    {
      id: "gasolina",
      day: "Hoy",
      title: "Gasolina",
      category: "transport",
      paidBy: "Pagaste tú",
      amountMinor: 120_000,
      yourShareMinor: 100_000,
    },
    {
      id: "despensa",
      day: "Ayer",
      title: "Despensa",
      category: "groceries",
      paidBy: "Pagaste tú",
      amountMinor: 96_000,
      yourShareMinor: 80_000,
    },
    {
      id: "cabana",
      day: "Ayer",
      title: "Cabaña, una noche",
      category: "lodging",
      paidBy: "Pagó Mariana",
      amountMinor: 282_000,
      yourShareMinor: -47_000,
    },
  ],
  freshId: null,
};

export const owedToYou = (plan: DemoPlan) =>
  FRIENDS.reduce((total, { id }) => total + plan.debts[id], 0);

/** One payment per friend who still owes you. */
export const debtors = (plan: DemoPlan) => FRIENDS.filter(({ id }) => plan.debts[id] > 0);

export const totalSpent = (plan: DemoPlan) =>
  plan.expenses.reduce((total, { amountMinor }) => total + amountMinor, 0);

/** Everyone in the Plan and whether they are even. You are once nobody owes you. */
export function memberStatuses(plan: DemoPlan) {
  return [
    { ...YOU, settled: owedToYou(plan) === 0 },
    ...FRIENDS.map(({ id, name, colorIndex }) => ({
      name,
      colorIndex,
      settled: plan.debts[id] === 0,
    })),
  ];
}

export type NewExpense = { title: string; category: CategoryId; amountMinor: number };

/** You paid for everyone, in equal parts. The leftover centavos go to the first friends in the list. */
export function addExpense(plan: DemoPlan, { title, category, amountMinor }: NewExpense): DemoPlan {
  const parts = allocate(amountMinor, Array<number>(MEMBER_COUNT).fill(1));
  const debts = { ...plan.debts };
  let lent = 0;
  for (const [index, { id }] of FRIENDS.entries()) {
    const part = parts[index] ?? 0;
    debts[id] += part;
    lent += part;
  }
  const id = `new-${plan.expenses.length}`;
  return {
    ...plan,
    debts,
    expenses: [
      {
        id,
        day: "Hoy",
        title,
        category,
        paidBy: "Pagaste tú",
        amountMinor,
        yourShareMinor: lent,
      },
      ...plan.expenses,
    ],
    freshId: id,
  };
}

/** You confirm the payment Luis registered. Anything he owes from later expenses stays. */
export function confirmLuisPayment(plan: DemoPlan): DemoPlan {
  if (plan.luisPayment !== "awaiting") return plan;
  return {
    ...plan,
    debts: { ...plan.debts, luis: plan.debts.luis - LUIS_PAYMENT },
    luisPayment: "confirmed",
  };
}

/** A friend paid you everything. If it was Luis, there is nothing left to confirm. */
export function receivePayment(plan: DemoPlan, friend: FriendId): DemoPlan {
  return {
    ...plan,
    debts: { ...plan.debts, [friend]: 0 },
    luisPayment: friend === "luis" ? "none" : plan.luisPayment,
  };
}
