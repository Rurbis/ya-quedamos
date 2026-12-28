import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  approveJoinRequest,
  cancelJoinRequest,
  createInvite,
  loadInvites,
  loadOwnJoinRequests,
  openInvite,
  rejectJoinRequest,
  requestToJoin,
  revokeInvite,
} from "./invitations";
import {
  endingOf,
  inviteMessage,
  invitePath,
  isInvitePath,
  readInviteToken,
  whatsAppUrl,
} from "./invite-link";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE";

function fakeSupabase(data: unknown = null, error: unknown = null) {
  const calls: unknown[][] = [];
  const client = {
    rpc: async (...call: unknown[]) => {
      calls.push(call);
      return { data, error };
    },
  };
  return { client: client as unknown as SupabaseClient<Database>, calls };
}

describe("the links of a Plan", () => {
  it("are made for some days and come back once", async () => {
    const { client, calls } = fakeSupabase(TOKEN);
    const simple = { days: 7, name: null, maxPeople: null } as const;
    await expect(createInvite(client, "plan", simple)).resolves.toBe(TOKEN);
    await createInvite(client, "plan", { days: 1, name: "La playa", maxPeople: 10 });
    expect(calls).toEqual([
      ["create_invite", { plan_id: "plan", days: 7 }],
      ["create_invite", { plan_id: "plan", days: 1, name: "La playa", max_people: 10 }],
    ]);
  });

  it("are listed without their token", async () => {
    const { client } = fakeSupabase([
      {
        id: "1",
        name: null,
        ending: endingOf(TOKEN),
        creator_id: "ana",
        created_by: "Ana",
        created_at: "2026-12-19",
        expires_at: "2026-12-26",
        people: 2,
        max_people: 5,
      },
    ]);
    await expect(loadInvites(client, "plan")).resolves.toEqual([
      {
        id: "1",
        name: null,
        ending: "-AbCdE",
        creatorId: "ana",
        createdBy: "Ana",
        createdAt: "2026-12-19",
        expiresAt: "2026-12-26",
        people: 2,
        maxPeople: 5,
      },
    ]);
  });
});

describe("openInvite", () => {
  const row = {
    state: "open",
    plan_id: null,
    plan_name: "Playa",
    emoji: "🏖️",
    invited_by: "Ana",
  };

  it("tells who invites and to what", async () => {
    await expect(openInvite(fakeSupabase([row]).client, TOKEN)).resolves.toEqual({
      state: "open",
      planId: null,
      planName: "Playa",
      emoji: "🏖️",
      invitedBy: "Ana",
    });
  });

  it("is null when the link does not work", async () => {
    await expect(openInvite(fakeSupabase([]).client, TOKEN)).resolves.toBeNull();
  });

  it("does not trust an answer with another shape", async () => {
    const { client } = fakeSupabase([{ ...row, state: "owner" }]);
    await expect(openInvite(client, TOKEN)).rejects.toThrow();
  });
});

describe("asking and deciding", () => {
  it("call the right function", async () => {
    const { client, calls } = fakeSupabase(true);
    await expect(requestToJoin(client, TOKEN)).resolves.toBe(true);
    await cancelJoinRequest(client, "request");
    await approveJoinRequest(client, "plan", "request", "juan");
    await rejectJoinRequest(client, "plan", "request");
    await revokeInvite(client, "plan", "invite");
    expect(calls).toEqual([
      ["request_to_join", { token: TOKEN }],
      ["cancel_join_request", { request_id: "request" }],
      [
        "approve_join_request",
        { plan_id: "plan", request_id: "request", claimed_member_id: "juan" },
      ],
      ["reject_join_request", { plan_id: "plan", request_id: "request" }],
      ["revoke_invite", { plan_id: "plan", invite_id: "invite" }],
    ]);
  });

  it("lists where the person waits", async () => {
    const { client } = fakeSupabase([{ id: "1", plan_name: "Playa", emoji: "🏖️" }]);
    await expect(loadOwnJoinRequests(client)).resolves.toEqual([
      { id: "1", planName: "Playa", emoji: "🏖️" },
    ]);
  });

  it("throws what the database refuses", async () => {
    const error = { message: "too_many_attempts" };
    await expect(requestToJoin(fakeSupabase(null, error).client, TOKEN)).rejects.toBe(error);
  });
});

describe("the address of an invitation", () => {
  it("goes both ways", () => {
    expect(invitePath(TOKEN)).toBe(`/unirse/${TOKEN}`);
    expect(readInviteToken(invitePath(TOKEN))).toBe(TOKEN);
    expect(readInviteToken(`${invitePath(TOKEN)}/`)).toBe(TOKEN);
  });

  it("has no token when it was cut short or is another screen", () => {
    const paths = ["/unirse", "/unirse/", `/unirse/${TOKEN.slice(1)}`, `/otra/${TOKEN}`, "/"];
    for (const path of paths) expect(readInviteToken(path), path).toBeNull();
  });

  it("is told apart from the other screens", () => {
    expect(isInvitePath(invitePath(TOKEN))).toBe(true);
    expect(isInvitePath("/planes")).toBe(false);
  });
});

describe("the message for WhatsApp", () => {
  it("carries the link whole, whatever the Plan is called", () => {
    const url = `https://example.com${invitePath(TOKEN)}`;
    const message = inviteMessage('Año nuevo & "amigos" #1', url);
    const sent = new URL(whatsAppUrl(message));
    expect(sent.origin).toBe("https://wa.me");
    expect(sent.searchParams.get("text")).toBe(message);
    expect(message.endsWith(url)).toBe(true);
  });
});
