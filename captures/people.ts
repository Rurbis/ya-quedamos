import { createPerson, type Device } from "../e2e/accounts";
import { callDatabase, daysAgo, joinPlan, newExpense, newPlan } from "../e2e/plans";

/** The friends of the pictures: made-up people with believable accounts that add up. */

export type Cast = Readonly<{ ana: Device; luis: Device; sofia: Device; diego: Device }>;

export async function createCast(): Promise<Cast> {
  const [ana, luis, sofia, diego] = await Promise.all(
    ["Ana García", "Luis Pérez", "Sofía Ruiz", "Diego Mora"].map((name) => createPerson(name)),
  );
  if (!ana || !luis || !sofia || !diego) throw new Error("Somebody is missing");
  return { ana, luis, sofia, diego };
}

/** The trip that the landing page tells, with the same numbers as src/lib/landing/trip.ts. */
export async function createTrip({ ana, luis, sofia, diego }: Cast): Promise<string> {
  const id = await newPlan(ana, { name: "Viaje a la playa", emoji: "🏖️" });
  for (const friend of [luis, sofia, diego]) await joinPlan(ana, friend, id);
  await newExpense(ana, id, {
    description: "Casa en la playa",
    amountMinor: 600_000,
    category: "lodging",
    spentOn: daysAgo(2),
  });
  await newExpense(luis, id, {
    description: "Súper",
    amountMinor: 180_000,
    category: "groceries",
    spentOn: daysAgo(1),
    paidBy: { 1: 180_000 },
  });
  await newExpense(sofia, id, {
    description: "Gasolina",
    amountMinor: 120_000,
    category: "fuel",
    spentOn: daysAgo(1),
    paidBy: { 2: 120_000 },
  });
  await newExpense(diego, id, {
    description: "Tacos al pastor",
    amountMinor: 100_000,
    category: "food",
    paidBy: { 3: 100_000 },
  });
  return id;
}

/** Rent and services, written down by themselves every month. */
export async function createFlat({ ana, luis, sofia }: Cast): Promise<string> {
  const id = await newPlan(ana, { name: "Depa", emoji: "🏠" });
  for (const friend of [luis, sofia]) await joinPlan(ana, friend, id);
  await newExpense(luis, id, {
    description: "Renta",
    amountMinor: 1_350_000,
    category: "rent",
    spentOn: daysAgo(4),
    paidBy: { 1: 1_350_000 },
    repeats: "monthly",
  });
  await newExpense(ana, id, {
    description: "Internet",
    amountMinor: 59_900,
    category: "services",
    spentOn: daysAgo(3),
    repeats: "monthly",
  });
  await newExpense(ana, id, {
    description: "Súper de la semana",
    amountMinor: 124_050,
    category: "groceries",
    spentOn: daysAgo(1),
  });
  return id;
}

/** Two people who do not split in halves. */
export async function createCouple({ ana, diego }: Cast): Promise<string> {
  const id = await newPlan(ana, { name: "Ana y Diego", emoji: "💛" });
  await joinPlan(ana, diego, id);
  await newExpense(diego, id, {
    description: "Cena de aniversario",
    amountMinor: 128_000,
    category: "food",
    spentOn: daysAgo(5),
    paidBy: { 1: 128_000 },
  });
  await newExpense(ana, id, {
    description: "Boletos del concierto",
    amountMinor: 240_000,
    category: "fun",
    spentOn: daysAgo(2),
  });
  await newExpense(ana, id, {
    description: "Despensa",
    amountMinor: 96_000,
    category: "groceries",
    method: "percent",
    split: [6_000, 4_000],
  });
  return id;
}

/** A party with people who never open an account: they are only a name in the Plan. */
export async function createParty({ ana, luis }: Cast): Promise<string> {
  const id = await newPlan(ana, { name: "Posada 2026", emoji: "🎉" });
  await joinPlan(ana, luis, id);
  for (const name of ["Tío Juan", "Mariana", "Doña Lupe", "Beto"]) {
    await callDatabase(ana.client.rpc("add_pending_member", { plan_id: id, name }));
  }
  await newExpense(ana, id, {
    description: "Piñata y dulces",
    amountMinor: 84_000,
    category: "shopping",
    spentOn: daysAgo(1),
  });
  await newExpense(luis, id, {
    description: "Ponche y pozole",
    amountMinor: 210_000,
    category: "food",
    paidBy: { 1: 210_000 },
  });
  await newExpense(ana, id, {
    description: "Bocina y luces",
    amountMinor: 60_000,
    category: "fun",
    paidBy: { 0: 60_000 },
  });
  return id;
}
