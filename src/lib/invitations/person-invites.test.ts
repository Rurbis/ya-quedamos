import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  answerPlanInvite,
  cancelPersonInvite,
  invitePerson,
  loadPeopleToInvite,
  loadPlanInvites,
} from "./person-invites";

function fakeSupabase(data: unknown = null) {
  const calls: unknown[][] = [];
  const client = {
    rpc: async (...call: unknown[]) => {
      calls.push(call);
      return { data, error: null };
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

describe("inviting without a link", () => {
  it("lists whom the admin can invite and how it goes with each one", async () => {
    const { client, calls } = fakeSupabase([
      {
        id: "ana",
        name: "Ana",
        photo_path: null,
        is_friend: true,
        was_member: false,
        state: "invited",
        invite_id: "1",
      },
    ]);
    await expect(loadPeopleToInvite(client, "plan")).resolves.toEqual([
      {
        id: "ana",
        name: "Ana",
        photoPath: null,
        isFriend: true,
        wasMember: false,
        state: "invited",
        inviteId: "1",
      },
    ]);
    expect(calls).toEqual([["people_to_invite", { plan_id: "plan" }]]);
  });

  it("can offer the place of somebody without an account", async () => {
    const { client, calls } = fakeSupabase();
    await invitePerson(client, "plan", "ana", "mar");
    await invitePerson(client, "plan", "ana");
    await cancelPersonInvite(client, "plan", "1");
    expect(calls).toEqual([
      ["invite_person", { plan_id: "plan", person_id: "ana", claimed_member_id: "mar" }],
      ["invite_person", { plan_id: "plan", person_id: "ana", claimed_member_id: undefined }],
      ["cancel_person_invite", { plan_id: "plan", invite_id: "1" }],
    ]);
  });
});

describe("being invited", () => {
  it("says who invites, to which Plan and as whom", async () => {
    const { client } = fakeSupabase([
      {
        id: "1",
        plan_name: "Playa",
        emoji: "🏖️",
        invited_by: "Luis",
        photo_path: null,
        claims: "Mar",
        was_member: false,
        created_at: "2026-12-27",
      },
    ]);
    await expect(loadPlanInvites(client)).resolves.toEqual([
      {
        id: "1",
        planName: "Playa",
        emoji: "🏖️",
        invitedBy: "Luis",
        photoPath: null,
        claims: "Mar",
        wasMember: false,
      },
    ]);
  });

  it("gives the Plan to whoever says yes", async () => {
    await expect(answerPlanInvite(fakeSupabase("plan").client, "1", true)).resolves.toBe("plan");
    await expect(answerPlanInvite(fakeSupabase(null).client, "1", false)).resolves.toBeNull();
  });
});
