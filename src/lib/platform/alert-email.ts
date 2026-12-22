import * as z from "zod/mini";
import { describeAlert, isAboutScans } from "./alerts";

/*
 * The email to the author when an alert opens (SPEC-platform-admin §6). The database sets the alerts
 * aside in one step, at most once every 24 hours, and gives the addresses of the author: only the
 * secret key may ask. If Resend does not take the email, the alerts go back, so the next try sends it.
 *
 * By HTTP, without libraries, like the rest of the Worker: the free plan has 10 ms of processor.
 * https://resend.com/docs/api-reference/emails/send-email
 */

export type AlertEmailSettings = Readonly<{
  supabaseUrl: string;
  secretKey: string;
  resendKey: string;
  from: string;
  /** Where the app lives, for the link to the panel. */
  siteUrl: string | null;
}>;

/** The email is not from a domain of our own yet: Resend only lets it reach the owner of the account. */
export const DEFAULT_FROM = "Ya Quedamos <onboarding@resend.dev>";
const RESEND = "https://api.resend.com/emails";

export type AlertEmailOutcome = "sent" | "nothing" | "failed";

const claimSchema = z.nullable(
  z.object({
    alerts: z.array(
      z.object({ id: z.number(), kind: z.string(), times: z.number(), created_at: z.string() }),
    ),
    to: z.array(z.string()),
    claimed_at: z.string(),
  }),
);

type Claim = NonNullable<z.infer<typeof claimSchema>>;

/** Whether it went and what Resend answered: never to whom, nor the key. */
const log = (event: string, detail: object = {}) =>
  console.log(JSON.stringify({ event: `alert_email.${event}`, ...detail }));
const logError = (event: string, detail: object = {}) =>
  console.error(JSON.stringify({ event: `alert_email.${event}`, ...detail }));

const filled = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

/** The settings of the Worker, or null without a key of Resend: then no email goes. */
export function readAlertEmailSettings(
  env: Readonly<Record<string, unknown>>,
): AlertEmailSettings | null {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY, RESEND_API_KEY, ALERT_EMAIL_FROM, SITE_URL } = env;
  if (!filled(SUPABASE_URL) || !filled(SUPABASE_SECRET_KEY) || !filled(RESEND_API_KEY)) return null;
  return {
    supabaseUrl: SUPABASE_URL.replace(/\/+$/, ""),
    secretKey: SUPABASE_SECRET_KEY,
    resendKey: RESEND_API_KEY,
    from: filled(ALERT_EMAIL_FROM) ? ALERT_EMAIL_FROM : DEFAULT_FROM,
    siteUrl: filled(SITE_URL) ? SITE_URL.replace(/\/+$/, "") : null,
  };
}

const MOMENT = new Intl.DateTimeFormat("es-MX", {
  timeZone: "America/Mexico_City",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
});

/** "Se acabó el crédito de la IA" inside a sentence: "se acabó el crédito de la IA". */
const inSentence = (title: string) => `${title.charAt(0).toLowerCase()}${title.slice(1)}`;

/** Plain text in Spanish: what happened, what the app did, what to check and where. */
export function writeAlertEmail(
  alerts: Claim["alerts"],
  siteUrl: string | null,
): { subject: string; text: string } {
  const [first] = alerts;
  const subject =
    alerts.length === 1 && first
      ? `Ya Quedamos: ${inSentence(describeAlert(first.kind).title)}`
      : `Ya Quedamos: ${alerts.length} alertas por revisar`;
  const items = alerts.map(({ kind, times, created_at }) => {
    const { title, check } = describeAlert(kind);
    const since = MOMENT.format(new Date(created_at));
    const count = times === 1 ? `el ${since}` : `${times} veces desde el ${since}`;
    return `- ${title} (${count}, hora del centro de México).\n  ${check}`;
  });
  const panel = siteUrl
    ? `Revisa el panel: ${siteUrl}/admin`
    : "Revisa el panel: en la app, Ajustes > Panel de la plataforma.";
  const text = [
    "Hola.",
    "Ya Quedamos necesita que revises algo:",
    items.join("\n\n"),
    ...(alerts.some(({ kind }) => isAboutScans(kind))
      ? [
          "Mientras tanto, la app pausó la lectura de tickets una hora y después vuelve a probar sola. La gente puede seguir anotando sus gastos a mano.",
        ]
      : []),
    panel,
    "Cuando lo resuelvas, cierra la alerta en el panel con «Ya lo resolví». Este correo sale como mucho una vez cada 24 horas.",
  ].join("\n\n");
  return { subject, text };
}

const callDatabase = (
  { supabaseUrl, secretKey }: AlertEmailSettings,
  name: string,
  args: object,
  fetcher: typeof fetch,
) =>
  fetcher(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: secretKey },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(10_000),
  });

/** The alerts that wait for an email, set aside for this one; null when there is nothing to send. */
async function claim(settings: AlertEmailSettings, fetcher: typeof fetch): Promise<Claim | null> {
  const response = await callDatabase(settings, "claim_alert_email", {}, fetcher);
  if (!response.ok) throw new Error(`claim_alert_email answered ${response.status}`);
  return claimSchema.parse(await response.json());
}

/** Gives the alerts back, so the next try sends them. */
async function release(settings: AlertEmailSettings, claimed: Claim, fetcher: typeof fetch) {
  try {
    const response = await callDatabase(
      settings,
      "release_alert_email",
      { alert_ids: claimed.alerts.map(({ id }) => id), claimed_at: claimed.claimed_at },
      fetcher,
    );
    if (!response.ok) logError("release_failed", { status: response.status });
  } catch (cause) {
    logError("release_failed", { detail: cause instanceof Error ? cause.name : "unknown" });
  }
}

/** The name of the error of Resend, e.g. "validation_error": it says what to fix, and nobody's data. */
async function resendError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    const parsed = z.object({ name: z.string() }).safeParse(body);
    return parsed.success ? parsed.data.name : "unknown";
  } catch {
    return "unknown";
  }
}

/** Sends the email if an alert waits for one. It never throws: an alert never breaks what called it. */
export async function sendAlertEmail(
  settings: AlertEmailSettings,
  fetcher: typeof fetch = fetch,
): Promise<AlertEmailOutcome> {
  let claimed: Claim | null;
  try {
    claimed = await claim(settings, fetcher);
  } catch (cause) {
    logError("claim_failed", { detail: cause instanceof Error ? cause.message : "unknown" });
    return "failed";
  }
  if (!claimed || claimed.alerts.length === 0) return "nothing";

  const { subject, text } = writeAlertEmail(claimed.alerts, settings.siteUrl);
  // The same alerts set aside at the same moment are the same email: Resend sends it once.
  const key = `platform-alerts/${claimed.alerts.map(({ id }) => id).join(",")}/${claimed.claimed_at}`;
  try {
    const response = await fetcher(RESEND, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.resendKey}`,
        "Idempotency-Key": key.slice(0, 256),
      },
      body: JSON.stringify({ from: settings.from, to: claimed.to, subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) {
      log("sent", { alerts: claimed.alerts.length, status: response.status });
      return "sent";
    }
    logError("refused", { status: response.status, name: await resendError(response) });
  } catch (cause) {
    logError("refused", { detail: cause instanceof Error ? cause.name : "unknown" });
  }
  await release(settings, claimed, fetcher);
  return "failed";
}
