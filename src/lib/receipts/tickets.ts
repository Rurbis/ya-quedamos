import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import type { NewTicket } from "@/lib/expenses/draft";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";
import { receiptSchema, type Receipt } from "./receipt";

/*
 * The photos of the tickets and what the AI reads in them. The database decides who can see, add or
 * remove each photo and how many somebody can read. All of these throw; describeError() explains it.
 */

type Client = SupabaseClient<Database>;

const TICKETS = "receipts";
const URL_SECONDS = 600;
/** When to ask for a new address, with time to spare. */
export const TICKET_URL_FRESH_MS = (URL_SECONDS - 120) * 1000;

const statusOf = (error: object) => ("statusCode" in error ? String(error.statusCode) : "");

/** Uploads a photo that prepareTicket() already made small. Returns its path, for the expense. */
export async function uploadTicket(
  client: Client,
  planId: string,
  { id, photo, mark }: NewTicket,
): Promise<string> {
  const path = `${planId}/${id}.jpg`;
  const { error } = await client.storage.from(TICKETS).upload(path, photo, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    // What find_same_ticket() compares.
    ...(mark && { metadata: { mark } }),
  });
  // 409: the answer got lost on the way, and this is the second try. It is already there.
  if (error && statusOf(error) !== "409") {
    throw statusOf(error) === "403" ? new Error("ticket_refused") : error;
  }
  return path;
}

/** Only once no expense uses it: before that, the database keeps it. */
export async function removeTicket(client: Client, path: string): Promise<void> {
  const { error } = await client.storage.from(TICKETS).remove([path]);
  if (error) throw error;
}

/** An address that shows a private photo for ten minutes. */
export async function ticketUrl(client: Client, path: string): Promise<string> {
  const { data, error } = await client.storage.from(TICKETS).createSignedUrl(path, URL_SECONDS);
  if (error) throw error;
  return data.signedUrl;
}

const scansSchema = z.tuple([
  z.object({ remaining: z.int(), monthly: z.int(), refusal: z.nullable(z.string()) }),
]);

/** How many tickets this person can still read this month. `refusal`: why nobody can right now. */
export async function loadMyScans(client: Client) {
  const [scans] = scansSchema.parse(await answer(client.rpc("my_scans")));
  return scans;
}

export type MyScans = Awaited<ReturnType<typeof loadMyScans>>;

const refusalSchema = z.object({ error: z.string() });

/** Sends the photo to the AI, in the parts that cutTicket() makes, and returns what it read. Nothing is saved. */
export async function scanTicket(
  client: Client,
  {
    planId,
    currency,
    photos,
    signal,
  }: { planId: string; currency: string; photos: readonly Blob[]; signal: AbortSignal },
): Promise<Receipt> {
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error("session_expired");
  const query = new URLSearchParams({
    plan: planId,
    currency,
    sizes: photos.map(({ size }) => size).join(),
  });
  const response = await fetch(`/api/receipts/scan?${query.toString()}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/octet-stream",
    },
    body: new Blob([...photos]),
    signal,
  });
  const text = await response.text();
  if (response.ok) return receiptSchema.parse(JSON.parse(text));

  let refusal: unknown;
  try {
    refusal = JSON.parse(text);
  } catch {
    // Not from the route: the server itself gave up, e.g. it ran out of time.
    refusal = { error: "scan_busy" };
  }
  throw new Error(refusalSchema.parse(refusal).error);
}
