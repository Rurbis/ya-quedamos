import type { SupabaseClient } from "@supabase/supabase-js";
import { nameDayInside, nameTime, toDay } from "@/lib/dates/format-date";
import { formatMoney } from "@/lib/money/format-money";
import { answer } from "@/lib/supabase/answer";
import { sendPushesSoon } from "@/lib/push/send-soon";
import type { Database } from "@/lib/supabase/database.types";

/*
 * "Recordar" in Saldos (SPEC-notifications §3): whoever is owed tells whoever owes, once every 24 hours
 * per person. The database keeps that limit; these functions show when it opens again and write the
 * message for WhatsApp, which goes through the person's own phone and not through the app.
 */

type Client = SupabaseClient<Database>;

export const REMIND_EVERY_MS = 24 * 60 * 60 * 1000;

export type Reminder = { toMemberId: string; createdAt: string };

/** The reminders I sent in this Plan in the last 24 hours. */
export async function loadMyReminders(
  client: Client,
  planId: string,
  myMemberId: string,
  now: Date = new Date(),
): Promise<Reminder[]> {
  const rows = await answer(
    client
      .from("debt_reminders")
      .select("to_member_id, created_at")
      .eq("plan_id", planId)
      .eq("from_member_id", myMemberId)
      .gt("created_at", new Date(now.getTime() - REMIND_EVERY_MS).toISOString())
      .order("created_at", { ascending: false }),
  );
  return rows.map(({ to_member_id, created_at }) => ({
    toMemberId: to_member_id,
    createdAt: created_at,
  }));
}

/** Sends the reminder. Says when it was sent; the database refuses a second one within 24 hours. */
export async function remindDebt(
  client: Client,
  planId: string,
  memberId: string,
): Promise<string> {
  const sentAt = await answer(client.rpc("remind_debt", { plan_id: planId, member_id: memberId }));
  sendPushesSoon(client);
  return sentAt;
}

/** When that person can be reminded again, or null if now. */
export function nextReminder(
  reminders: readonly Reminder[],
  memberId: string,
  now: Date = new Date(),
): Date | null {
  const times = reminders
    .filter(({ toMemberId }) => toMemberId === memberId)
    .map(({ createdAt }) => new Date(createdAt).getTime() + REMIND_EVERY_MS)
    .filter((time) => time > now.getTime());
  return times.length === 0 ? null : new Date(Math.max(...times));
}

/** "Ya le recordaste. Puedes otra vez mañana a las 3:45 p.m." */
export function describeNextReminder(next: Date, now: Date = new Date()): string {
  return `Ya le recordaste. Puedes otra vez ${nameDayInside(toDay(next), now)} a las ${nameTime(next)}`;
}

type Debt = {
  debtorName: string;
  amountMinor: number;
  currency: string;
  planName: string;
  planEmoji: string;
  /** Where to see the accounts. Only for someone with an account: nobody else can open it. */
  link?: string;
};

/** The message, already written, that WhatsApp opens with: the person picks who gets it. */
export function whatsappLink({
  debtorName,
  amountMinor,
  currency,
  planName,
  planEmoji,
  link,
}: Debt) {
  const lines = [
    `Hola, ${debtorName}. En ${planEmoji} ${planName} te toca pagarme ${formatMoney(amountMinor, currency)}.`,
    link ? `Las cuentas están en Ya Quedamos: ${link}` : "Lo anotamos en Ya Quedamos.",
  ];
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}
