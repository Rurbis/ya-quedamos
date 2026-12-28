import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import type { Database } from "@/lib/supabase/database.types";
import { answer } from "@/lib/supabase/answer";
import { sendPushesSoon } from "@/lib/push/send-soon";

/*
 * Links to join a Plan (SPEC-invitations). The database decides who can do each thing: these functions
 * only ask, and throw what it refuses. describeError() puts it into words.
 */

type Client = SupabaseClient<Database>;

/** How many days a link can last. */
export const INVITE_DAYS = [1, 7, 30] as const;
export type InviteDays = (typeof INVITE_DAYS)[number];
export const DEFAULT_INVITE_DAYS: InviteDays = 7;

// ── The links of a Plan ─────────────────────────────────────────────────────────────────────────

export type Invite = {
  id: string;
  name: string | null;
  /** How its token ends, to recognize it in a chat. The links from before do not have it. */
  ending: string | null;
  /** The member who made it. */
  creatorId: string;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  /** Who came in with it, and how many can. Null: any number. */
  people: number;
  maxPeople: number | null;
};

// The generated types do not know that the columns of a function can be null.
const inviteSchema = z.pipe(
  z.object({
    id: z.string(),
    name: z.nullable(z.string()),
    ending: z.nullable(z.string()),
    creator_id: z.string(),
    created_by: z.string(),
    created_at: z.string(),
    expires_at: z.string(),
    people: z.int(),
    max_people: z.nullable(z.int()),
  }),
  z.transform((row): Invite => ({
    id: row.id,
    name: row.name,
    ending: row.ending,
    creatorId: row.creator_id,
    createdBy: row.created_by,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    people: row.people,
    maxPeople: row.max_people,
  })),
);

/** The links that somebody new can use. Their tokens are gone: the database only keeps a hash. */
export async function loadInvites(client: Client, planId: string): Promise<Invite[]> {
  const rows = await answer(client.rpc("list_invites", { plan_id: planId }));
  return z.array(inviteSchema).parse(rows);
}

export type NewInvite = {
  days: InviteDays;
  /** Only for the admins, to tell it from the others. */
  name: string | null;
  /** How many people it can let in. */
  maxPeople: number | null;
};

/** Returns the token of the new link. It cannot be read again. */
export const createInvite = (
  client: Client,
  planId: string,
  { days, name, maxPeople }: NewInvite,
): Promise<string> =>
  answer(
    client.rpc("create_invite", {
      plan_id: planId,
      days,
      ...(name !== null && { name }),
      ...(maxPeople !== null && { max_people: maxPeople }),
    }),
  );

export async function revokeInvite(client: Client, planId: string, inviteId: string) {
  await answer(client.rpc("revoke_invite", { plan_id: planId, invite_id: inviteId }));
}

// ── Whoever has the link ────────────────────────────────────────────────────────────────────────

const invitationSchema = z.object({
  /** "open": they have not asked yet. */
  state: z.enum(["open", "pending", "rejected", "member"]),
  plan_id: z.nullable(z.string()),
  plan_name: z.string(),
  emoji: z.string(),
  invited_by: z.string(),
});

export type Invitation = {
  state: z.infer<typeof invitationSchema>["state"];
  /** Only for those who are already in the Plan. */
  planId: string | null;
  planName: string;
  emoji: string;
  invitedBy: string;
};

/** Null when the link does not work, whatever the reason. */
export async function openInvite(client: Client, token: string): Promise<Invitation | null> {
  const [row] = await answer(client.rpc("open_invite", { token }));
  if (!row) return null;
  const { state, plan_id, plan_name, emoji, invited_by } = invitationSchema.parse(row);
  return { state, planId: plan_id, planName: plan_name, emoji, invitedBy: invited_by };
}

/** False when the link stopped working in the meantime. */
export async function requestToJoin(client: Client, token: string): Promise<boolean> {
  const asked = await answer(client.rpc("request_to_join", { token }));
  sendPushesSoon(client);
  return asked;
}

export type OwnJoinRequest = { id: string; planName: string; emoji: string };

/** The Plans the person asked to join and where nobody has answered yet. */
export async function loadOwnJoinRequests(client: Client): Promise<OwnJoinRequest[]> {
  const rows = await answer(client.rpc("my_join_requests"));
  return rows.map(({ id, plan_name, emoji }) => ({ id, planName: plan_name, emoji }));
}

export async function cancelJoinRequest(client: Client, requestId: string) {
  await answer(client.rpc("cancel_join_request", { request_id: requestId }));
}

// ── The admins decide ───────────────────────────────────────────────────────────────────────────

/** With claimedMemberId, the person takes the place of that member without an account. */
export async function approveJoinRequest(
  client: Client,
  planId: string,
  requestId: string,
  claimedMemberId?: string,
) {
  await answer(
    client.rpc("approve_join_request", {
      plan_id: planId,
      request_id: requestId,
      claimed_member_id: claimedMemberId,
    }),
  );
}

export async function rejectJoinRequest(client: Client, planId: string, requestId: string) {
  await answer(client.rpc("reject_join_request", { plan_id: planId, request_id: requestId }));
}
