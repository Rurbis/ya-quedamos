import * as z from "zod/mini";
import { flushPushes, readPushSettings, type PushSettings } from "@/lib/push/send-pushes";

/*
 * What the Worker does every day at 12:00 UTC, 06:00 in central Mexico (SPEC-recurring §6): the database
 * writes down the recurring expenses that are due, and the photos that no expense uses are deleted.
 * Then notices older than 60 days go, and the pushes that wait are sent (SPEC-notifications §6).
 *
 * It talks to Supabase by HTTP, without its library, like the reading of tickets: the free plan of
 * Cloudflare gives 10 ms of processor. Only the secret key may run it, and it only lives in the Worker.
 */

export type DailySettings = Readonly<{
  supabaseUrl: string;
  secretKey: string;
  /** Null without the VAPID keys: then no push goes. */
  push: PushSettings | null;
}>;

export type DailyReport = Readonly<{
  created: number;
  paused: number;
  photos: number;
  /** Notices older than 60 days that were deleted. */
  forgotten: number;
  /** Pushes that reached a device. */
  pushed: number;
}>;

type Fetch = typeof fetch;

const answerSchema = z.object({
  created: z.number(),
  paused: z.number(),
  receipts: z.array(z.string()),
});

/** Only counts and names of settings: never a key, nor whose expenses they are. */
const log = (event: string, detail: object = {}) =>
  console.log(JSON.stringify({ event: `daily_task.${event}`, ...detail }));
const logError = (event: string, detail: object = {}) =>
  console.error(JSON.stringify({ event: `daily_task.${event}`, ...detail }));

const filled = (value: unknown): value is string => typeof value === "string" && value !== "";

/** The settings of the Worker (see .dev.vars.example), or null if one is missing. */
export function readDailySettings(env: Readonly<Record<string, unknown>>): DailySettings | null {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = env;
  if (filled(SUPABASE_URL) && filled(SUPABASE_SECRET_KEY)) {
    return {
      supabaseUrl: SUPABASE_URL.replace(/\/+$/, ""),
      secretKey: SUPABASE_SECRET_KEY,
      push: readPushSettings({
        supabaseUrl: SUPABASE_URL,
        secretKey: SUPABASE_SECRET_KEY,
        publicKey: VAPID_PUBLIC_KEY,
        privateKey: VAPID_PRIVATE_KEY,
      }),
    };
  }
  const missing = [
    ...(filled(SUPABASE_URL) ? [] : ["SUPABASE_URL"]),
    ...(filled(SUPABASE_SECRET_KEY) ? [] : ["SUPABASE_SECRET_KEY"]),
  ];
  logError("not_configured", { missing });
  return null;
}

const headers = ({ secretKey }: DailySettings) => ({
  "Content-Type": "application/json",
  apikey: secretKey,
});

/**
 * Deletes photos of the bucket `receipts` and says how many were there. Those that fail stay, and the
 * database lists them again the next day.
 * https://supabase.com/docs/reference/javascript/storage-from-remove
 */
export async function removePhotos(
  settings: DailySettings,
  paths: readonly string[],
  fetcher: Fetch = fetch,
): Promise<number> {
  if (paths.length === 0) return 0;
  const response = await fetcher(`${settings.supabaseUrl}/storage/v1/object/receipts`, {
    method: "DELETE",
    headers: headers(settings),
    body: JSON.stringify({ prefixes: paths }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    logError("photos_failed", { status: response.status });
    return 0;
  }
  return z.array(z.unknown()).parse(await response.json()).length;
}

/** Deletes the notices older than 60 days. A failure only waits for tomorrow. */
async function forgetOldNotices(settings: DailySettings, fetcher: Fetch): Promise<number> {
  const response = await fetcher(`${settings.supabaseUrl}/rest/v1/rpc/forget_old_notifications`, {
    method: "POST",
    headers: headers(settings),
    body: "{}",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    logError("notices_failed", { status: response.status });
    return 0;
  }
  return z.number().parse(await response.json());
}

/**
 * Rounds of 10 devices: the recurring expenses of the day can leave many pushes, and a run of the
 * Worker has 50 calls (each round takes 12; the rest of the task, 3).
 */
const PUSH_ROUNDS = 3;
const PUSH_ROUND = 10;

/** What waits since the last time someone asked, the recurring expenses of today included. */
async function sendPushes(settings: DailySettings, fetcher: Fetch): Promise<number> {
  if (!settings.push) return 0;
  let sent = 0;
  try {
    for (let round = 0; round < PUSH_ROUNDS; round += 1) {
      const report = await flushPushes(settings.push, fetcher, PUSH_ROUND);
      sent += report.sent;
      if (report.devices < PUSH_ROUND) break;
    }
  } catch (error) {
    logError("push_failed", { detail: error instanceof Error ? error.message : "unknown" });
  }
  return sent;
}

/** The whole daily task. It throws if the database did not answer, so the run shows up as failed. */
export async function runDailyTasks(
  settings: DailySettings | null,
  fetcher: Fetch = fetch,
): Promise<DailyReport | null> {
  if (!settings) return null;
  const response = await fetcher(`${settings.supabaseUrl}/rest/v1/rpc/run_daily_tasks`, {
    method: "POST",
    headers: headers(settings),
    body: "{}",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    logError("database_failed", { status: response.status });
    throw new Error(`run_daily_tasks answered ${response.status}`);
  }
  const { created, paused, receipts } = answerSchema.parse(await response.json());
  const photos = await removePhotos(settings, receipts, fetcher);
  const forgotten = await forgetOldNotices(settings, fetcher);
  const pushed = await sendPushes(settings, fetcher);
  const report = { created, paused, photos, forgotten, pushed };
  log("done", report);
  return report;
}
