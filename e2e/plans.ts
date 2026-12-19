import type { Device } from "./accounts";

/** Plans for the tests, made with the same functions of the database that the app calls. */

/** Throws what the database refused. */
export async function callDatabase<T>(
  request: PromiseLike<{ data: T; error: { message: string } | null }>,
): Promise<T> {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data;
}

type Details = { name?: string; emoji?: string; currency?: string };

export async function newPlan(
  { client }: Device,
  { name = "Viaje a la playa", emoji = "🏖️", currency = "MXN" }: Details = {},
): Promise<string> {
  const id = await callDatabase(client.rpc("create_plan", { name, emoji, currency }));
  if (!id) throw new Error("create_plan() returned no id");
  return id;
}
