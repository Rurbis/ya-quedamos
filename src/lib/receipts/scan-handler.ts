import * as z from "zod/mini";
import {
  ReceiptParserError,
  type ReceiptFailure,
  type ReceiptParser,
  type TokenUsage,
} from "@/lib/ai/receipt-parser";
import { sendAlertEmail, type AlertEmailSettings } from "@/lib/platform/alert-email";

/*
 * What the route /api/receipts/scan does: take one of this person's scans, have the AI read the photo and
 * write down how it ended. It talks to the database by HTTP, without the library of Supabase: on the
 * free plan of Cloudflare a request has 10 ms of processor.
 *
 * The database decides who can scan, with the session of that person (ADR-0003). The secret key is only
 * for finish_receipt_scan(): otherwise anybody could give themselves their scans back.
 */

/** The same limit as the bucket `receipts`. */
const MAX_PHOTO_BYTES = 500 * 1024;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type ScanSettings = Readonly<{
  supabaseUrl: string;
  publishableKey: string;
  secretKey: string;
  parser: ReceiptParser;
  /** Null without the key of Resend: the alert is still in the panel. */
  alertEmail: AlertEmailSettings | null;
}>;

/** What the database can refuse with, which the person has to know. */
const REFUSALS = new Set([
  "plan_not_found",
  "plan_archived",
  "plan_trashed",
  "too_many_changes",
  "scan_off",
  "scans_full_today",
  "scan_limit_reached",
  "too_many_scans",
  "too_many_scans_today",
]);

/** What only the author can fix: the database opens an alert, and the author gets an email. */
const ALERTS: ReadonlySet<ReceiptFailure> = new Set(["out_of_credit", "misconfigured"]);

/** What the person sees for each failure: nobody can fix the credit from their phone. */
const FAILURES: Readonly<Record<ReceiptFailure, { status: number; error: string }>> = {
  busy: { status: 503, error: "scan_busy" },
  bad_answer: { status: 502, error: "scan_failed" },
  out_of_credit: { status: 503, error: "scan_off" },
  misconfigured: { status: 503, error: "scan_off" },
};

const refuse = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Only codes: never the ticket, nor who it belongs to. */
const log = (event: string, detail: string) =>
  console.error(JSON.stringify({ event: `receipt_scan.${event}`, detail }));

const callDatabase = (
  { supabaseUrl }: ScanSettings,
  name: string,
  headers: Record<string, string>,
  args: object,
) =>
  fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10_000),
  });

/** Takes one of their scans, or answers why it cannot. */
async function start(settings: ScanSettings, session: string, planId: string) {
  const response = await callDatabase(
    settings,
    "start_receipt_scan",
    { apikey: settings.publishableKey, Authorization: session },
    { plan_id: planId },
  );
  const body: unknown = await response.json();
  if (response.ok) return z.uuid().parse(body);
  if (response.status === 401 || response.status === 403) return refuse(401, "session_expired");

  const { message } = z.object({ message: z.string() }).parse(body);
  if (REFUSALS.has(message)) return refuse(409, message);
  throw new Error(`start ${response.status}`);
}

async function finish(
  settings: ScanSettings,
  scanId: string,
  outcome: ReceiptFailure | "read" | "not_a_receipt",
  usage?: TokenUsage,
) {
  try {
    const response = await callDatabase(
      settings,
      "finish_receipt_scan",
      { apikey: settings.secretKey },
      {
        scan_id: scanId,
        outcome,
        model: settings.parser.model,
        input_tokens: usage?.inputTokens ?? null,
        output_tokens: usage?.outputTokens ?? null,
      },
    );
    if (!response.ok) log("finish", String(response.status));
  } catch (cause) {
    // The ticket is already read. The scan gives itself back after five minutes.
    log("finish", cause instanceof Error ? cause.name : "unknown");
  }
}

/** A JPEG that is not too large, or null. The device already made it that way. */
async function readPhoto(request: Request): Promise<Uint8Array | null> {
  if (Number(request.headers.get("Content-Length")) > MAX_PHOTO_BYTES) return null;
  const photo = new Uint8Array(await request.arrayBuffer());
  const isJpeg = photo[0] === 0xff && photo[1] === 0xd8 && photo[2] === 0xff;
  return isJpeg && photo.length <= MAX_PHOTO_BYTES ? photo : null;
}

/** Without settings there is no key yet: everything works but reading (SPEC-receipts §3). */
export async function handleScan(
  request: Request,
  settings: ScanSettings | null,
): Promise<Response> {
  if (!settings) return refuse(503, "scan_off");
  const session = request.headers.get("Authorization");
  if (!session?.startsWith("Bearer ")) return refuse(401, "session_expired");

  const { searchParams } = new URL(request.url);
  const planId = searchParams.get("plan") ?? "";
  const currency = searchParams.get("currency") ?? "";
  if (!UUID.test(planId) || !/^[A-Z]{3}$/.test(currency)) return refuse(400, "scan_failed");
  const photo = await readPhoto(request);
  if (!photo) return refuse(400, "scan_failed");

  let scanId: string | Response;
  try {
    scanId = await start(settings, session, planId);
  } catch (cause) {
    log("start", cause instanceof Error ? `${cause.name} ${cause.message}` : "unknown");
    return refuse(503, "scan_busy");
  }
  if (typeof scanId !== "string") return scanId;

  try {
    const today = new Date().toISOString().slice(0, 10);
    const { receipt, usage } = await settings.parser.read(photo, { currency, today });
    if (!receipt.is_receipt) {
      await finish(settings, scanId, "not_a_receipt", usage);
      return refuse(422, "not_a_receipt");
    }
    await finish(settings, scanId, "read", usage);
    return Response.json(receipt, { headers: { "Cache-Control": "no-store" } });
  } catch (cause) {
    const { failure, detail, usage } =
      cause instanceof ReceiptParserError
        ? cause
        : new ReceiptParserError("bad_answer", cause instanceof Error ? cause.name : "unknown");
    log(failure, detail);
    await finish(settings, scanId, failure, usage);
    if (ALERTS.has(failure) && settings.alertEmail) {
      const { alertEmail } = settings;
      await sendAlertEmail({
        ...alertEmail,
        siteUrl: alertEmail.siteUrl ?? new URL(request.url).origin,
      });
    }
    const { status, error } = FAILURES[failure];
    return refuse(status, error);
  }
}
