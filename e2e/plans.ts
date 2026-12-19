import type { Device } from "./accounts";

/** Plans for the tests, made with the same functions of the database that the app calls. */

/** Throws what the database refused. */
export async function callDatabase<T>(
  request: PromiseLike<{ data: T; error: null } | { data: null; error: { message: string } }>,
): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data as T;
}

type Details = { name?: string; emoji?: string; currency?: string };

export async function newPlan(
  { client }: Device,
  { name = "Viaje a la playa", emoji = "🏖️", currency = "MXN" }: Details = {},
): Promise<string> {
  return callDatabase(client.rpc("create_plan", { name, emoji, currency }));
}

/** The token of a new link to join a Plan. */
export const newInvite = ({ client }: Device, planId: string): Promise<string> =>
  callDatabase(client.rpc("create_invite", { plan_id: planId, days: 7 }));
