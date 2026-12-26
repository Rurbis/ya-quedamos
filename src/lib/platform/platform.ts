import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

export { describeAlert } from "./alerts";

/*
 * The panel of the platform (SPEC-platform-admin.md). The database decides who sees it: every function
 * here answers `not_allowed` to anybody who is not the author.
 */

type Client = SupabaseClient<Database>;

const count = z.number();
const when = z.string();

const overviewSchema = z.object({
  generated_at: when,
  alerts: z.array(
    z.object({
      id: count,
      kind: z.string(),
      created_at: when,
      last_seen_at: when,
      times: count,
      emailed_at: z.nullable(when),
    }),
  ),
  scans: z.object({
    is_on: z.boolean(),
    paused_until: z.nullable(when),
    monthly_per_person: count,
    daily_total: count,
    updated_at: when,
    today: count,
    month: z.object({
      asked: count,
      read: count,
      not_a_receipt: count,
      busy: count,
      bad_answer: count,
      out_of_credit: count,
      misconfigured: count,
      input_tokens: count,
      output_tokens: count,
    }),
    days: z.array(z.object({ day: z.string(), asked: count })),
  }),
  people: z.object({ accounts: count, new: count, active: count }),
  plans: z.object({ open: count, moving: count, archived: count }),
  push: z.object({ devices: count, sent: count, failed: count }),
  // In bytes, out of what the free plan of Supabase gives.
  space: z.object({
    database: z.object({ used: count, limit: count }),
    photos: z.object({ used: count, limit: count }),
  }),
  daily: z.nullable(
    z.object({
      ran_at: when,
      created: count,
      paused: count,
      photos: count,
      forgotten: count,
      pushed: count,
      failed: z.array(z.string()),
      late: z.boolean(),
    }),
  ),
});

export type Overview = z.infer<typeof overviewSchema>;
export type Alert = Overview["alerts"][number];
export type ScanUsage = Overview["scans"];
export type Space = Overview["space"]["database"];
export type DailyRun = NonNullable<Overview["daily"]>;

/** Whether the person signed in is the author. Only about themselves. */
export async function amIPlatformAdmin(client: Client): Promise<boolean> {
  return answer(client.rpc("am_i_platform_admin"));
}

/** Every number of the panel, or null for anybody who is not the author. */
export async function loadOverview(client: Client): Promise<Overview | null> {
  const { data, error } = await client.rpc("platform_overview");
  if (error) {
    if (error.message === "not_allowed") return null;
    throw error;
  }
  return overviewSchema.parse(data);
}

export type ScanSettings = Readonly<{
  isOn: boolean;
  monthlyPerPerson: number;
  dailyTotal: number;
}>;

/** The same bounds as update_scan_settings() in the database. */
export const SCAN_LIMITS = {
  monthlyPerPerson: { min: 0, max: 100 },
  dailyTotal: { min: 0, max: 500 },
} as const;

export async function updateScanSettings(
  client: Client,
  { isOn, monthlyPerPerson, dailyTotal }: ScanSettings,
): Promise<void> {
  await answer(
    client.rpc("update_scan_settings", {
      is_on: isOn,
      monthly_per_person: monthlyPerPerson,
      daily_total: dailyTotal,
    }),
  );
}

/** Ends the pause after the credit ran out: the next ticket tries again. */
export async function resumeScans(client: Client): Promise<void> {
  await answer(client.rpc("resume_scans"));
}

export async function resolveAlert(client: Client, alertId: number): Promise<void> {
  await answer(client.rpc("resolve_platform_alert", { alert_id: alertId }));
}

export type ScanState = "on" | "off" | "paused";

export function scanState({
  is_on,
  paused_until,
}: Pick<ScanUsage, "is_on" | "paused_until">): ScanState {
  if (!is_on) return "off";
  return paused_until === null ? "on" : "paused";
}

/** The ways a scan can fail, as the panel names them. */
export const SCAN_FAILURES = [
  ["busy", "La IA estaba ocupada"],
  ["bad_answer", "Respuesta que no se pudo leer"],
  ["out_of_credit", "Sin cupo"],
  ["misconfigured", "El modelo no funciona"],
] as const satisfies readonly (readonly [keyof ScanUsage["month"], string])[];

/** What Cloudflare gives each day, to the whole account (ADR-0005). After that it stops, and never charges. */
export const FREE_NEURONS_A_DAY = 10_000;

/** What our model spends for each million tokens: https://developers.cloudflare.com/workers-ai/platform/pricing/ */
const NEURONS = { input: 9_091, output: 27_273 };

type Tokens = Pick<ScanUsage["month"], "input_tokens" | "output_tokens">;

export function estimatedNeurons({ input_tokens, output_tokens }: Tokens): number {
  return Math.ceil((input_tokens * NEURONS.input + output_tokens * NEURONS.output) / 1_000_000);
}

const MEGABYTE = 1024 * 1024;
const WHOLE = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });

/** "menos de 1 MB", "412 MB" or "1 GB". */
export function nameSpace(bytes: number): string {
  const megabytes = bytes / MEGABYTE;
  if (megabytes < 1) return bytes === 0 ? "0 MB" : "menos de 1 MB";
  if (megabytes < 1024) return `${WHOLE.format(Math.floor(megabytes))} MB`;
  return `${(megabytes / 1024).toLocaleString("es-MX", { maximumFractionDigits: 1 })} GB`;
}

/** The part in use, from 0 to 100. Rounded down: 80 is when the alert opens, not before. */
export const percentUsed = ({ used, limit }: Space) => Math.floor((used / limit) * 100);

/** The steps of the daily task that can fail, as the panel names them. */
export const DAILY_STEPS: Readonly<Record<string, string>> = {
  photos: "borrar fotos",
  notices: "borrar avisos viejos",
  push: "mandar push",
  email: "mandar el correo de alertas",
};
