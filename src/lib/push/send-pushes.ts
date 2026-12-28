import * as z from "zod/mini";
import { describeNotice, toNotice } from "@/lib/notifications/notifications";
import { utf8 } from "./base64url.ts";
import { encryptPush } from "./encrypt-push.ts";
import { audienceOf, importSigningKey, vapidAuthorization, type VapidKeys } from "./vapid.ts";

/*
 * Sends the pushes that wait (SPEC-notifications §6): the database hands out up to 10 at a time with the
 * devices of each one, they go encrypted to each browser's push service, and the database hears how each
 * one ended. Plain fetch, like the daily task: the free Worker has 10 ms of processor and 50 calls.
 */

export type PushSettings = Readonly<{
  supabaseUrl: string;
  secretKey: string;
  vapid: VapidKeys;
  /** Only in the tests: the fake push service on 127.0.0.1. */
  testOrigin?: string;
}>;

/** Notices sent, failed for good, waiting again, and devices forgotten; `devices` is how many it tried. */
export type PushReport = Readonly<{
  sent: number;
  failed: number;
  retry: number;
  gone: number;
  devices: number;
}>;

type Fetch = typeof fetch;

/** Each push goes once per device: what a device answered. */
export type Delivery = "delivered" | "gone" | "retry" | "failed";

const claimedSchema = z.array(
  z.object({
    notification_id: z.int(),
    endpoint: z.string(),
    p256dh: z.string(),
    auth: z.string(),
    kind: z.string(),
    /** Null: about two people, not about a Plan. */
    plan_id: z.nullable(z.string()),
    entity_id: z.string(),
    facts: z.unknown(),
  }),
);
export type Claimed = z.infer<typeof claimedSchema>[number];

/** The four push services of the browsers (SPEC-notifications §3). Nothing else gets a request. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

export function isPushService(endpoint: string, testOrigin?: string): boolean {
  try {
    const url = new URL(endpoint);
    if (testOrigin && url.origin === testOrigin) return true;
    return url.protocol === "https:" && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

/** What the phone shows: the same words as the bell, and the screen it opens. */
export type PushMessage = Readonly<{ title: string; body: string; url: string; tag: string }>;

export function pushMessage(row: Claimed): PushMessage | null {
  const notice = toNotice({
    id: row.notification_id,
    plan_id: row.plan_id,
    kind: row.kind,
    entity_id: row.entity_id,
    facts: row.facts,
    created_at: "",
    read_at: null,
  });
  if (!notice) return null;
  const { title, detail, href } = describeNotice(notice);
  return { title, body: detail, url: href, tag: `notice-${row.notification_id}` };
}

/** RFC 8030 §5 and what the services answer: 201 is delivered, 404 and 410 mean the device is gone. */
export function deliveryOf(status: number): Delivery {
  if (status >= 200 && status < 300) return "delivered";
  if (status === 404 || status === 410) return "gone";
  if (status === 408 || status === 429 || status >= 500) return "retry";
  return "failed";
}

/** A push that waited a day no longer goes (SPEC-notifications §3). */
const TTL_SECONDS = 24 * 60 * 60;

/** One signature per push service and run: the JWT says who sends, not what. */
function signer(vapid: VapidKeys, signingKey: CryptoKey) {
  const headers = new Map<string, Promise<string>>();
  return (audience: string) => {
    const known = headers.get(audience);
    if (known) return known;
    const made = vapidAuthorization(vapid, signingKey, audience);
    headers.set(audience, made);
    return made;
  };
}

async function deliver(
  row: Claimed,
  settings: PushSettings,
  sign: (audience: string) => Promise<string>,
  fetcher: Fetch,
): Promise<Delivery> {
  const message = pushMessage(row);
  if (!message || !isPushService(row.endpoint, settings.testOrigin)) return "failed";
  try {
    const body = await encryptPush(utf8(JSON.stringify(message)), row);
    const response = await fetcher(row.endpoint, {
      method: "POST",
      headers: {
        Authorization: await sign(audienceOf(row.endpoint)),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(TTL_SECONDS),
        Urgency: "normal",
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    return deliveryOf(response.status);
  } catch {
    // No answer, or it took too long: it waits for the next run.
    return "retry";
  }
}

/** Per notice: sent if any device got it; otherwise again later if any device may get it then. */
export function settle(rows: readonly Claimed[], deliveries: readonly Delivery[]) {
  const byNotice = new Map<number, Delivery[]>();
  rows.forEach((row, index) => {
    const known = byNotice.get(row.notification_id) ?? [];
    byNotice.set(row.notification_id, [...known, deliveries[index] ?? "retry"]);
  });
  const sent: number[] = [];
  const retry: number[] = [];
  const failed: number[] = [];
  for (const [id, outcomes] of byNotice) {
    if (outcomes.includes("delivered")) sent.push(id);
    else if (outcomes.includes("retry")) retry.push(id);
    else failed.push(id);
  }
  const endpoints = (wanted: Delivery) =>
    rows.filter((_, index) => deliveries[index] === wanted).map(({ endpoint }) => endpoint);
  return { sent, failed, retry, delivered: endpoints("delivered"), gone: endpoints("gone") };
}

const callDatabase = (settings: PushSettings, name: string, args: object, fetcher: Fetch) =>
  fetcher(`${settings.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: settings.secretKey },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10_000),
  });

/** Only counts: never who, nor what the notices say. */
const log = (event: string, detail: object = {}) =>
  console.log(JSON.stringify({ event: `push.${event}`, ...detail }));

/** One run: up to `deliveries` pushes. Throws if the database did not answer. */
export async function flushPushes(
  settings: PushSettings,
  fetcher: Fetch = fetch,
  deliveries = 10,
): Promise<PushReport> {
  // Wrong keys fail here, before any push is taken from the database.
  const signingKey = await importSigningKey(settings.vapid);
  const claimed = await callDatabase(settings, "claim_pushes", { deliveries }, fetcher);
  if (!claimed.ok) throw new Error(`claim_pushes answered ${claimed.status}`);
  const rows = claimedSchema.parse(await claimed.json());
  if (rows.length === 0) return { sent: 0, failed: 0, retry: 0, gone: 0, devices: 0 };

  const sign = signer(settings.vapid, signingKey);
  const outcomes = await Promise.all(rows.map((row) => deliver(row, settings, sign, fetcher)));
  const result = settle(rows, outcomes);
  const finished = await callDatabase(settings, "finish_pushes", result, fetcher);
  if (!finished.ok) throw new Error(`finish_pushes answered ${finished.status}`);

  const report = {
    sent: result.sent.length,
    failed: result.failed.length,
    retry: result.retry.length,
    gone: result.gone.length,
    devices: rows.length,
  };
  log("done", report);
  return report;
}

const filled = (value: unknown): value is string => typeof value === "string" && value !== "";

/** Who to contact about the pushes (RFC 8292 §2.1): the project's public page. */
export const VAPID_SUBJECT = "https://github.com/Rurbis/ya-quedamos";

/** The settings for push, or null if one is missing: then everything works except the push. */
export function readPushSettings(values: {
  supabaseUrl?: unknown;
  secretKey?: unknown;
  publicKey?: unknown;
  privateKey?: unknown;
  testOrigin?: unknown;
}): PushSettings | null {
  const { supabaseUrl, secretKey, publicKey, privateKey, testOrigin } = values;
  if (!filled(supabaseUrl) || !filled(secretKey) || !filled(publicKey) || !filled(privateKey)) {
    return null;
  }
  return {
    supabaseUrl: supabaseUrl.replace(/\/+$/, ""),
    secretKey,
    vapid: { publicKey, privateKey, subject: VAPID_SUBJECT },
    testOrigin: filled(testOrigin) ? testOrigin : undefined,
  };
}
