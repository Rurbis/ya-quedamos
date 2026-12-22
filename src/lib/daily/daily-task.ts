import * as z from "zod/mini";
import {
  readAlertEmailSettings,
  sendAlertEmail,
  type AlertEmailOutcome,
  type AlertEmailSettings,
} from "@/lib/platform/alert-email";
import { flushPushes, readPushSettings, type PushSettings } from "@/lib/push/send-pushes";

/*
 * What the Worker does every day at 12:00 UTC, 06:00 in central Mexico (SPEC-recurring §6): the database
 * writes down the recurring expenses that are due, and the photos that no expense uses are deleted.
 * Then notices older than 60 days go, and the pushes that wait are sent (SPEC-notifications §6). Last,
 * the email to the author of an alert that is still waiting for one goes, and the run is written down
 * for the panel of the platform (SPEC-platform-admin §6). A step that fails does not stop the others.
 *
 * It talks to Supabase by HTTP, without its library, like the reading of tickets: the free plan of
 * Cloudflare gives 10 ms of processor. Only the secret key may run it, and it only lives in the Worker.
 */

export type DailySettings = Readonly<{
  supabaseUrl: string;
  secretKey: string;
  /** Null without the VAPID keys: then no push goes. */
  push: PushSettings | null;
  /** Null without the key of Resend: then no email goes. */
  alertEmail: AlertEmailSettings | null;
}>;

/** The steps that can fail without stopping the task, as the database names them. */
export type DailyStep = "photos" | "notices" | "push" | "email";

export type DailyReport = Readonly<{
  created: number;
  paused: number;
  photos: number;
  /** Notices older than 60 days that were deleted. */
  forgotten: number;
  /** Pushes that reached a device. */
  pushed: number;
  failed: readonly DailyStep[];
  email: AlertEmailOutcome | "off";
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
      alertEmail: readAlertEmailSettings(env),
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

const why = (cause: unknown) => (cause instanceof Error ? cause.message : "unknown");

/** Deletes photos of the bucket `receipts`: how many went, or null if Storage did not answer. */
async function deletePhotos(
  settings: DailySettings,
  paths: readonly string[],
  fetcher: Fetch,
): Promise<number | null> {
  if (paths.length === 0) return 0;
  try {
    const response = await fetcher(`${settings.supabaseUrl}/storage/v1/object/receipts`, {
      method: "DELETE",
      headers: headers(settings),
      body: JSON.stringify({ prefixes: paths }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      logError("photos_failed", { status: response.status });
      return null;
    }
    return z.array(z.unknown()).parse(await response.json()).length;
  } catch (cause) {
    logError("photos_failed", { detail: why(cause) });
    return null;
  }
}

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
  return (await deletePhotos(settings, paths, fetcher)) ?? 0;
}

/** Deletes the notices older than 60 days, or null if it could not: it waits for tomorrow. */
async function forgetOldNotices(settings: DailySettings, fetcher: Fetch): Promise<number | null> {
  try {
    const response = await fetcher(`${settings.supabaseUrl}/rest/v1/rpc/forget_old_notifications`, {
      method: "POST",
      headers: headers(settings),
      body: "{}",
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      logError("notices_failed", { status: response.status });
      return null;
    }
    return z.number().parse(await response.json());
  } catch (cause) {
    logError("notices_failed", { detail: why(cause) });
    return null;
  }
}

/**
 * Rounds of 10 devices: the recurring expenses of the day can leave many pushes, and a run of the
 * Worker has 50 calls. Each round takes 12; the rest of the task, 7 (the database, Storage, the old
 * notices, the email with its two calls to the database, and the record of the run).
 */
const PUSH_ROUNDS = 3;
const PUSH_ROUND = 10;

/** What waits since the last time someone asked, the recurring expenses of today included. */
async function sendPushes(
  settings: DailySettings,
  fetcher: Fetch,
): Promise<{ sent: number; ok: boolean }> {
  if (!settings.push) return { sent: 0, ok: true };
  let sent = 0;
  try {
    for (let round = 0; round < PUSH_ROUNDS; round += 1) {
      const report = await flushPushes(settings.push, fetcher, PUSH_ROUND);
      sent += report.sent;
      if (report.devices < PUSH_ROUND) break;
    }
    return { sent, ok: true };
  } catch (cause) {
    logError("push_failed", { detail: why(cause) });
    return { sent, ok: false };
  }
}

/** Writes the run down for the panel. Without it the panel says the task is late: never silent. */
async function recordRun(settings: DailySettings, report: DailyReport, fetcher: Fetch) {
  const { created, paused, photos, forgotten, pushed, failed } = report;
  const run = { created, paused, photos, forgotten, pushed, failed };
  try {
    const response = await fetcher(`${settings.supabaseUrl}/rest/v1/rpc/record_daily_run`, {
      method: "POST",
      headers: headers(settings),
      body: JSON.stringify({ report: run }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) logError("record_failed", { status: response.status });
  } catch (cause) {
    logError("record_failed", { detail: why(cause) });
  }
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
  const photos = await deletePhotos(settings, receipts, fetcher);
  const forgotten = await forgetOldNotices(settings, fetcher);
  const push = await sendPushes(settings, fetcher);
  // In case the email of an alert could not go when it opened.
  const email = settings.alertEmail ? await sendAlertEmail(settings.alertEmail, fetcher) : "off";
  const failed: DailyStep[] = [
    ...(photos === null ? (["photos"] as const) : []),
    ...(forgotten === null ? (["notices"] as const) : []),
    ...(push.ok ? [] : (["push"] as const)),
    ...(email === "failed" ? (["email"] as const) : []),
  ];
  const report: DailyReport = {
    created,
    paused,
    photos: photos ?? 0,
    forgotten: forgotten ?? 0,
    pushed: push.sent,
    failed,
    email,
  };
  await recordRun(settings, report, fetcher);
  log("done", report);
  return report;
}
