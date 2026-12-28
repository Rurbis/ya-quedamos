import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { sendPushesSoon } from "@/lib/push/send-soon";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

/*
 * Inviting somebody to a Plan without a link (SPEC-friends). The admin chooses the person, so whoever
 * says yes comes in at once.
 */

type Client = SupabaseClient<Database>;

// ── The admins invite ───────────────────────────────────────────────────────────────────────────

const personSchema = z.pipe(
  z.object({
    id: z.string(),
    name: z.string(),
    photo_path: z.nullable(z.string()),
    is_friend: z.boolean(),
    was_member: z.boolean(),
    state: z.enum(["free", "invited", "declined", "asked"]),
    invite_id: z.nullable(z.string()),
  }),
  z.transform((row): PersonToInvite => ({
    id: row.id,
    name: row.name,
    photoPath: row.photo_path,
    isFriend: row.is_friend,
    wasMember: row.was_member,
    state: row.state,
    inviteId: row.invite_id,
  })),
);

export type PersonToInvite = {
  id: string;
  name: string;
  photoPath: string | null;
  /** The others share some other Plan with the admin. */
  isFriend: boolean;
  /** They were in this Plan: coming back, they get their place back. */
  wasMember: boolean;
  /** "declined": they said no a few days ago. "asked": they opened a link, and wait to be let in. */
  state: "free" | "invited" | "declined" | "asked";
  /** The invitation that waits for their answer. */
  inviteId: string | null;
};

/** Friends first, then the people of their other Plans. Whoever is in the Plan is not here. */
export async function loadPeopleToInvite(
  client: Client,
  planId: string,
): Promise<PersonToInvite[]> {
  const rows = await answer(client.rpc("people_to_invite", { plan_id: planId }));
  return z.array(personSchema).parse(rows);
}

/** With claimedMemberId, the person will take the place of that member without an account. */
export async function invitePerson(
  client: Client,
  planId: string,
  personId: string,
  claimedMemberId?: string,
) {
  await answer(
    client.rpc("invite_person", {
      plan_id: planId,
      person_id: personId,
      claimed_member_id: claimedMemberId,
    }),
  );
  sendPushesSoon(client);
}

export async function cancelPersonInvite(client: Client, planId: string, inviteId: string) {
  await answer(client.rpc("cancel_person_invite", { plan_id: planId, invite_id: inviteId }));
}

// ── Whoever is invited ──────────────────────────────────────────────────────────────────────────

const inviteSchema = z.pipe(
  z.object({
    id: z.string(),
    plan_name: z.string(),
    emoji: z.string(),
    invited_by: z.string(),
    photo_path: z.nullable(z.string()),
    claims: z.nullable(z.string()),
    was_member: z.boolean(),
  }),
  z.transform((row): PlanInvite => ({
    id: row.id,
    planName: row.plan_name,
    emoji: row.emoji,
    invitedBy: row.invited_by,
    photoPath: row.photo_path,
    claims: row.claims,
    wasMember: row.was_member,
  })),
);

export type PlanInvite = {
  id: string;
  planName: string;
  emoji: string;
  /** The admin who sent it, and their photo. */
  invitedBy: string;
  photoPath: string | null;
  /** The name of the member without an account whose place they would take. */
  claims: string | null;
  wasMember: boolean;
};

export async function loadPlanInvites(client: Client): Promise<PlanInvite[]> {
  return z.array(inviteSchema).parse(await answer(client.rpc("my_plan_invites")));
}

/** Returns the Plan they came into, or null if they said no. */
export async function answerPlanInvite(
  client: Client,
  inviteId: string,
  accept: boolean,
): Promise<string | null> {
  const planId = await answer(client.rpc("answer_plan_invite", { invite_id: inviteId, accept }));
  if (accept) sendPushesSoon(client);
  return planId;
}
