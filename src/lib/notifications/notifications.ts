import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { formatMoney } from "@/lib/money/format-money";
import { planPath } from "@/lib/plans/plan-path";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

/*
 * The notices of the bell. The database writes each one together with what caused it, with the names and
 * amounts as they were (SPEC-notifications §3); these functions read them and put them into words. The
 * Worker uses the same words for the push.
 */

type Client = SupabaseClient<Database>;

export const NOTICE_KINDS = [
  "expense_added",
  "recurring_added",
  "join_request",
  "join_accepted",
  "payment_to_confirm",
  "payment_confirmed",
  "payment_rejected",
  "debt_reminder",
] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

const name = z.nullable(z.optional(z.string()));
const noticeFacts = z.object({
  plan: z.string(),
  emoji: z.string(),
  currency: z.string(),
  actor: name,
  description: z.optional(z.string()),
  amount_minor: z.optional(z.int()),
  from: name,
  to: name,
  yours: z.optional(z.boolean()),
});
export type NoticeFacts = z.infer<typeof noticeFacts>;

export type Notice = {
  id: number;
  planId: string;
  kind: NoticeKind;
  entityId: string;
  facts: NoticeFacts;
  createdAt: string;
  readAt: string | null;
};

/** How many the bell shows. The daily task forgets those older than 60 days. */
export const NOTICES_SHOWN = 50;

const row = z.object({
  id: z.int(),
  plan_id: z.string(),
  kind: z.enum(NOTICE_KINDS),
  entity_id: z.string(),
  facts: noticeFacts,
  created_at: z.string(),
  read_at: z.nullable(z.string()),
});

/** Turns a row into a notice. Null for a kind this version of the app does not know yet. */
export function toNotice(value: unknown): Notice | null {
  const parsed = row.safeParse(value);
  if (!parsed.success) return null;
  const { id, plan_id, kind, entity_id, facts, created_at, read_at } = parsed.data;
  return {
    id,
    planId: plan_id,
    kind,
    entityId: entity_id,
    facts,
    createdAt: created_at,
    readAt: read_at,
  };
}

/** The person's latest notices, newest first. The database only gives them their own. */
export async function loadNotices(client: Client): Promise<Notice[]> {
  const rows = await answer(
    client
      .from("notifications")
      .select("id, plan_id, kind, entity_id, facts, created_at, read_at")
      .order("id", { ascending: false })
      .limit(NOTICES_SHOWN),
  );
  return rows.map(toNotice).filter((notice) => notice !== null);
}

/** How many are waiting in the bell. */
export async function countUnread(client: Client): Promise<number> {
  const { count, error } = await client
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

/** Everything in the bell, read. Says whether it worked: if not, they stay new until the next visit. */
export async function markNoticesRead(client: Client): Promise<boolean> {
  const { error } = await client.rpc("mark_notifications_read");
  return !error;
}

/** "9+" when there are more: the badge has room for two characters. */
export const countLabel = (count: number): string => (count > 9 ? "9+" : String(count));

/** What the notice is about, to pick its icon. */
export type NoticeTopic = "expense" | "recurring" | "request" | "payment" | "rejected" | "reminder";

export type NoticeText = {
  topic: NoticeTopic;
  /** Who did what: "Ana agregó «Tacos»". */
  title: string;
  /** How much and where: "$480.00 · 🏠 Depa". */
  detail: string;
  /** Where it is dealt with. */
  href: string;
};

const SOMEBODY = "Alguien";

/** Puts a notice into words, the same in the bell and in the push. */
export function describeNotice({ kind, planId, entityId, facts }: Notice): NoticeText {
  const actor = facts.actor ?? SOMEBODY;
  const from = facts.from ?? SOMEBODY;
  const plan = `${facts.emoji} ${facts.plan}`;
  const money =
    facts.amount_minor === undefined ? null : formatMoney(facts.amount_minor, facts.currency);
  const detail = (...parts: (string | null)[]) => parts.filter((part) => part !== null).join(" · ");
  const balances = `${planPath(planId)}?ver=saldos`;

  switch (kind) {
    case "expense_added":
      return {
        topic: "expense",
        title: `${actor} agregó «${facts.description ?? "un gasto"}»`,
        detail: detail(money, plan),
        href: `${planPath(planId)}?gasto=${entityId}`,
      };
    case "recurring_added":
      return {
        topic: "recurring",
        title: `Se anotó solo «${facts.description ?? "un gasto recurrente"}»`,
        detail: detail(money, plan),
        href: `${planPath(planId)}?gasto=${entityId}`,
      };
    case "join_request":
      return {
        topic: "request",
        title: `${actor} quiere unirse`,
        detail: detail(plan, "Acéptalo o recházalo en el Plan"),
        href: planPath(planId),
      };
    case "join_accepted":
      return {
        topic: "request",
        title: `${actor} te aceptó en el Plan`,
        detail: plan,
        href: planPath(planId),
      };
    case "payment_to_confirm":
      return {
        topic: "payment",
        title: facts.yours
          ? `${from} dice que te pagó`
          : `${from} dice que le pagó a ${facts.to ?? SOMEBODY}`,
        detail: detail(money, plan, "Confirma si llegó"),
        href: balances,
      };
    case "payment_confirmed":
      return {
        topic: "payment",
        title: facts.yours ? `${actor} confirmó tu pago` : `${actor} confirmó el pago de ${from}`,
        detail: detail(money, plan),
        href: balances,
      };
    case "payment_rejected":
      return {
        topic: "rejected",
        title: facts.yours
          ? `${actor} dice que no le llegó tu pago`
          : `${actor} dice que no le llegó el pago de ${from}`,
        detail: detail(money, plan),
        href: balances,
      };
    case "debt_reminder":
      return {
        topic: "reminder",
        title: `${actor} te recuerda lo que debes`,
        detail: detail(money === null ? null : `Debes ${money}`, plan),
        href: balances,
      };
  }
}
