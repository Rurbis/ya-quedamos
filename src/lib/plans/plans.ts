import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { settleUp } from "@/lib/money/settle-up";
import { settlementSchema, type Settlement } from "@/lib/settlements/settlements";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

/*
 * Plans and their members. The database decides who can do each thing (supabase/migrations): these
 * functions only ask. All of them throw the library's error; describeError() puts it into words.
 */

type Client = SupabaseClient<Database>;

export const MAX_MEMBERS = 50;

const memberSchema = z.pipe(
  z.object({
    id: z.string(),
    user_id: z.nullable(z.string()),
    name: z.string(),
    photo: z.nullable(z.string()),
    role: z.enum(["admin", "member"]),
    status: z.enum(["active", "left", "removed", "deleted"]),
    position: z.int(),
    balance_minor: z.int(),
  }),
  z.transform(({ user_id, photo, balance_minor, ...member }) => ({
    ...member,
    /** Null: somebody without an account. */
    userId: user_id,
    photoPath: photo,
    /** Positive: others owe them. Negative: they owe. */
    balanceMinor: balance_minor,
  })),
);

export type Member = z.infer<typeof memberSchema>;

const joinRequestSchema = z.pipe(
  z.object({
    id: z.string(),
    name: z.string(),
    photo: z.nullable(z.string()),
    was_member: z.boolean(),
    link: z.object({
      name: z.nullable(z.string()),
      ending: z.nullable(z.string()),
      max_people: z.nullable(z.int()),
      is_full: z.boolean(),
    }),
  }),
  z.transform(({ photo, was_member, link, ...request }) => ({
    ...request,
    photoPath: photo,
    /** The link they used. */
    link: {
      name: link.name,
      ending: link.ending,
      maxPeople: link.max_people,
      isFull: link.is_full,
    },
    /** They were in the Plan before, so they get their own place back. */
    wasMember: was_member,
  })),
);

/** Somebody who opened a link and waits for an admin. */
export type JoinRequest = z.infer<typeof joinRequestSchema>;

/** Open, put away by an admin, or deleted and waiting in the trash. */
const PLAN_STATUSES = ["active", "archived", "trashed"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];
const planStatus = z.enum(PLAN_STATUSES);

export type Plan = {
  id: string;
  name: string;
  emoji: string;
  currency: string;
  status: PlanStatus;
  /** Archived or in the trash: it can be seen, but nothing in it changes. */
  isReadOnly: boolean;
  createdAt: string;
  lastActivityAt: string;
  /** When it went to the trash. Null anywhere else. */
  trashedAt: string | null;
  /** The account that created it. Null once it was deleted. */
  createdBy: string | null;
  /** Whether it has any expense or payment. */
  hasMovements: boolean;
  me: Member;
  /** Everybody who is or was in the Plan, in order of arrival. */
  members: Member[];
  /** Who is asking to get in, the first one first. Always empty for those who are not admins. */
  joinRequests: JoinRequest[];
  /** The payments that wait for whoever received them, the first one first. */
  pendingSettlements: Settlement[];
};

async function askForPlans(client: Client, planId?: string): Promise<Plan[]> {
  const rows = await answer(client.rpc("my_plans", { only_plan: planId }));
  return rows.map((row) => {
    const members = z.array(memberSchema).parse(row.members);
    const me = members.find(({ id }) => id === row.my_member_id);
    if (!me) throw new Error("my_plans() returned a Plan without its reader");
    const status = planStatus.parse(row.status);
    return {
      id: row.id,
      name: row.name,
      emoji: row.emoji,
      currency: row.currency,
      status,
      isReadOnly: status !== "active",
      createdAt: row.created_at,
      lastActivityAt: row.last_activity_at,
      trashedAt: row.trashed_at,
      createdBy: row.created_by,
      hasMovements: row.has_movements,
      me,
      members,
      joinRequests: z.array(joinRequestSchema).parse(row.join_requests),
      pendingSettlements: z.array(settlementSchema).parse(row.pending_settlements),
    };
  });
}

/** The person's Plans: the open ones with the latest news first, and then the others. */
export const loadPlans = (client: Client) => askForPlans(client);

/** Null when it does not exist or is not theirs: the database does not say which. */
export async function loadPlan(client: Client, planId: string): Promise<Plan | null> {
  return (await askForPlans(client, planId))[0] ?? null;
}

export const currentMembers = ({ members }: Pick<Plan, "members">): Member[] =>
  members.filter(({ status }) => status === "active");

/** Who takes part in the accounts: those who are in the Plan or left it with something to settle. */
export const countedMembers = ({ members }: Pick<Plan, "members">): Member[] =>
  members.filter(({ status, balanceMinor }) => status === "active" || balanceMinor !== 0);

/** How many payments would leave everybody even. */
export const countMissingPayments = ({ members }: Pick<Plan, "members">): number =>
  settleUp(members).length;

// ── Changes ─────────────────────────────────────────────────────────────────────────────────────

export type PlanDetails = Pick<Plan, "name" | "emoji" | "currency">;

/** Returns the id of the new Plan. */
export const createPlan = (client: Client, details: PlanDetails): Promise<string> =>
  answer(client.rpc("create_plan", details));

export async function updatePlan(client: Client, planId: string, details: PlanDetails) {
  await answer(client.rpc("update_plan", { plan_id: planId, ...details }));
}

export async function archivePlan(client: Client, planId: string) {
  await answer(client.rpc("archive_plan", { plan_id: planId }));
}

export async function reopenPlan(client: Client, planId: string) {
  await answer(client.rpc("reopen_plan", { plan_id: planId }));
}

/** Sends it to the trash, where it stays for TRASH_DAYS. */
export async function deletePlan(client: Client, planId: string) {
  await answer(client.rpc("delete_plan", { plan_id: planId }));
}

/** Out of the trash: it is open again. */
export async function restorePlan(client: Client, planId: string) {
  await answer(client.rpc("restore_plan", { plan_id: planId }));
}

/** Only for one that is in the trash. */
export async function deletePlanForever(client: Client, planId: string) {
  await answer(client.rpc("delete_plan_forever", { plan_id: planId }));
}

export async function leavePlan(client: Client, planId: string) {
  await answer(client.rpc("leave_plan", { plan_id: planId }));
}

/** Adds somebody who has no account, or not yet. */
export async function addPendingMember(client: Client, planId: string, name: string) {
  await answer(client.rpc("add_pending_member", { plan_id: planId, name }));
}

export async function renamePendingMember(
  client: Client,
  planId: string,
  memberId: string,
  name: string,
) {
  await answer(client.rpc("rename_pending_member", { plan_id: planId, member_id: memberId, name }));
}

export async function setMemberRole(
  client: Client,
  planId: string,
  memberId: string,
  role: Member["role"],
) {
  await answer(client.rpc("set_member_role", { plan_id: planId, member_id: memberId, role }));
}

export async function removeMember(client: Client, planId: string, memberId: string) {
  await answer(client.rpc("remove_member", { plan_id: planId, member_id: memberId }));
}
