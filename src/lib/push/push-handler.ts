import { flushPushes, type PushSettings } from "./send-pushes.ts";

/*
 * What the route /api/push does: after an action that leaves notices, the app of whoever did it asks the
 * Worker to send their pushes now instead of waiting for the daily task. Only someone signed in may ask;
 * what goes out is decided by the database, not by the request.
 */

export type PushRequestSettings = Readonly<{
  push: PushSettings | null;
  supabaseUrl: string;
  publishableKey: string;
}>;

type Fetch = typeof fetch;

const reply = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const logError = (event: string, detail: string) =>
  console.error(JSON.stringify({ event: `push.${event}`, detail }));

/** Whether the session belongs to someone. https://supabase.com/docs/reference/api/get-user */
async function signedIn(
  { supabaseUrl, publishableKey }: PushRequestSettings,
  session: string,
  fetcher: Fetch,
) {
  const response = await fetcher(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: publishableKey, Authorization: session },
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok;
}

export async function handlePushRequest(
  request: Request,
  settings: PushRequestSettings,
  fetcher: Fetch = fetch,
): Promise<Response> {
  if (!settings.push) return reply(503, { error: "push_off" });
  const session = request.headers.get("Authorization");
  if (!session?.startsWith("Bearer ")) return reply(401, { error: "session_expired" });
  try {
    if (!(await signedIn(settings, session, fetcher))) {
      return reply(401, { error: "session_expired" });
    }
    return reply(200, await flushPushes(settings.push, fetcher));
  } catch (error) {
    // They stay pending: the next request or the daily task sends them.
    logError("failed", error instanceof Error ? error.message : "unknown");
    return reply(502, { error: "push_failed" });
  }
}
