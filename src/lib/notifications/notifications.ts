import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { HOME_PATH } from "@/lib/auth/return-path";
import { FRIENDS_PATH } from "@/lib/friends/friend-link";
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

/** About something in a Plan. */
export const PLAN_NOTICE_KINDS = [
  "expense_added",
  "recurring_added",
  "join_request",
  "join_accepted",
  "plan_invite",
  "invite_accepted",
  "payment_to_confirm",
  "payment_confirmed",
  "payment_rejected",
  "debt_reminder",
] as const;
/** About two people, whatever their Plans (SPEC-friends §3). */
export const FRIEND_NOTICE_KINDS = ["friend_request", "friend_accepted"] as const;

const name = z.nullable(z.optional(z.string()));
const planFacts = z.object({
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
const friendFacts = z.object({ actor: name });
export type PlanNoticeFacts = z.infer<typeof planFacts>;

type AnyNotice = { id: number; entityId: string; createdAt: string; readAt: string | null };
export type PlanNotice = AnyNotice & {
  planId: string;
  kind: (typeof PLAN_NOTICE_KINDS)[number];
  facts: PlanNoticeFacts;
};
export type FriendNotice = AnyNotice & {
  planId: null;
  kind: (typeof FRIEND_NOTICE_KINDS)[number];
  facts: z.infer<typeof friendFacts>;
};
export type Notice = PlanNotice | FriendNotice;

/** How many the bell shows. The daily task forgets those older than 60 days. */
export const NOTICES_SHOWN = 50;

const anyRow = {
  id: z.int(),
  entity_id: z.string(),
  created_at: z.string(),
  read_at: z.nullable(z.string()),
};
const row = z.union([
  z.object({
    ...anyRow,
    plan_id: z.string(),
    kind: z.enum(PLAN_NOTICE_KINDS),
    facts: planFacts,
  }),
  z.object({
    ...anyRow,
    plan_id: z.null(),
    kind: z.enum(FRIEND_NOTICE_KINDS),
    facts: friendFacts,
  }),
]);

/** Turns a row into a notice. Null for a kind this version of the app does not know yet. */
export function toNotice(value: unknown): Notice | null {
  const parsed = row.safeParse(value);
  if (!parsed.success) return null;
  const { id, entity_id, created_at, read_at, ...about } = parsed.data;
  const notice = { id, entityId: entity_id, createdAt: created_at, readAt: read_at };
  return about.plan_id === null
    ? { ...notice, planId: null, kind: about.kind, facts: about.facts }
    : { ...notice, planId: about.plan_id, kind: about.kind, facts: about.facts };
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
export type NoticeTopic =
  "expense" | "recurring" | "request" | "friend" | "payment" | "rejected" | "reminder";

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

function describeFriendNotice({ kind, facts }: FriendNotice): NoticeText {
  const actor = facts.actor ?? SOMEBODY;
  switch (kind) {
    case "friend_request":
      return {
        topic: "friend",
        title: `${actor} te mandó una solicitud de amistad`,
        detail: "Contéstala en Amigos",
        href: FRIENDS_PATH,
      };
    case "friend_accepted":
      return {
        topic: "friend",
        title: `${actor} aceptó tu solicitud de amistad`,
        detail: "Ya se pueden invitar a sus Planes",
        href: FRIENDS_PATH,
      };
  }
}

function describePlanNotice({ kind, planId, entityId, facts }: PlanNotice): NoticeText {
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
    case "plan_invite":
      return {
        topic: "request",
        title: `${actor} te invitó a un Plan`,
        detail: detail(plan, "Contesta en Planes"),
        // They are not in the Plan yet: the invitation waits on top of theirs.
        href: HOME_PATH,
      };
    case "invite_accepted":
      return {
        topic: "request",
        title: `${actor} aceptó tu invitación`,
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

/** Puts a notice into words, the same in the bell and in the push. */
export const describeNotice = (notice: Notice): NoticeText =>
  notice.planId === null ? describeFriendNotice(notice) : describePlanNotice(notice);
