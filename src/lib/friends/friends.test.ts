import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { countPlansInCommon, describeSince, describeWhere } from "./describe-friends";
import { friendMessage, friendPath, isFriendPath, readFriendCode } from "./friend-link";
import {
  answerFriendRequest,
  askByFriendCode,
  askToBeFriends,
  blockPerson,
  cancelFriendRequest,
  loadBlocks,
  loadFriendRequests,
  loadFriends,
  loadFriendSettings,
  loadFriendSuggestions,
  loadPerson,
  openFriendCode,
  removeFriend,
  renewFriendCode,
  setTakesRequests,
  unblockPerson,
} from "./friends";

const CODE = "AbCdEfGhIjKlMnOpQr_-12";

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

describe("friends", () => {
  it("come with since when", async () => {
    const { client } = fakeSupabase([
      { id: "ana", name: "Ana", photo_path: null, friends_since: "2026-12-20" },
    ]);
    await expect(loadFriends(client)).resolves.toEqual([
      { id: "ana", name: "Ana", photoPath: null, since: "2026-12-20" },
    ]);
  });

  it("tells the requests one received from the ones one sent", async () => {
    const row = { photo_path: null, plans_in_common: 1, created_at: "2026-12-20" };
    const { client } = fakeSupabase([
      { ...row, id: "1", is_mine: false, person_id: "ana", name: "Ana" },
      { ...row, id: "2", is_mine: true, person_id: "luis", name: "Luis" },
    ]);
    const { received, sent } = await loadFriendRequests(client);
    expect(received).toEqual([
      { id: "1", personId: "ana", name: "Ana", photoPath: null, plansInCommon: 1 },
    ]);
    expect(sent.map(({ name }) => name)).toEqual(["Luis"]);
  });

  it("suggests people with where they are known from", async () => {
    const { client, calls } = fakeSupabase([
      {
        id: "ana",
        name: "Ana",
        photo_path: "ana/1.jpg",
        plans_in_common: 2,
        last_plan: "Depa",
        request_id: null,
      },
    ]);
    await expect(loadFriendSuggestions(client)).resolves.toEqual([
      {
        id: "ana",
        name: "Ana",
        photoPath: "ana/1.jpg",
        plansInCommon: 2,
        lastPlan: "Depa",
        requestId: null,
      },
    ]);
    expect(calls).toEqual([["friend_suggestions"]]);
  });

  it("passes on what each action needs", async () => {
    const { client, calls } = fakeSupabase();
    await answerFriendRequest(client, "1", true);
    await answerFriendRequest(client, "1", false);
    await cancelFriendRequest(client, "1");
    await removeFriend(client, "ana");
    await blockPerson(client, "ana");
    await unblockPerson(client, "ana");
    await setTakesRequests(client, false);
    expect(calls).toEqual([
      ["answer_friend_request", { request_id: "1", accept: true }],
      ["answer_friend_request", { request_id: "1", accept: false }],
      ["cancel_friend_request", { request_id: "1" }],
      ["remove_friend", { person_id: "ana" }],
      ["block_person", { person_id: "ana" }],
      ["unblock_person", { person_id: "ana" }],
      ["set_takes_requests", { takes: false }],
    ]);
  });

  it("says what they are after asking", async () => {
    await expect(askToBeFriends(fakeSupabase("friends").client, "ana")).resolves.toBe("friends");
    await expect(askToBeFriends(fakeSupabase("sent").client, "ana")).resolves.toBe("sent");
  });

  it("throws what the database refuses", async () => {
    const refusal = { message: "takes_no_requests" };
    await expect(askToBeFriends(fakeSupabase(null, refusal).client, "ana")).rejects.toBe(refusal);
  });

  it("lists who is blocked by name", async () => {
    const { client } = fakeSupabase([{ id: "ana", name: "Ana", blocked_at: "2026-12-20" }]);
    await expect(loadBlocks(client)).resolves.toEqual([{ id: "ana", name: "Ana" }]);
  });
});

describe("loadPerson", () => {
  it("has the Plans they share, and nothing else of theirs", async () => {
    const { client } = fakeSupabase([
      {
        name: "Ana",
        photo_path: null,
        state: "friends",
        request_id: null,
        takes_requests: true,
        friends_since: "2026-12-20",
        plans: [{ id: "1", name: "Depa", emoji: "🏠", is_archived: true }],
      },
    ]);
    await expect(loadPerson(client, "ana")).resolves.toEqual({
      name: "Ana",
      photoPath: null,
      state: "friends",
      requestId: null,
      takesRequests: true,
      friendsSince: "2026-12-20",
      plans: [{ id: "1", name: "Depa", emoji: "🏠", isArchived: true }],
    });
  });

  it("is nobody when there is nothing between them", async () => {
    await expect(loadPerson(fakeSupabase([]).client, "ana")).resolves.toBeNull();
  });
});

describe("one's own link", () => {
  it("comes with whether it takes requests, and can be changed", async () => {
    const settings = fakeSupabase([{ code: CODE, takes_requests: true }]);
    await expect(loadFriendSettings(settings.client)).resolves.toEqual({
      code: CODE,
      takesRequests: true,
    });
    await expect(renewFriendCode(fakeSupabase(CODE).client)).resolves.toBe(CODE);
  });

  it("opens to whose it is, or to nothing", async () => {
    const row = { name: "Ana", photo_path: null, state: "none" };
    await expect(openFriendCode(fakeSupabase([row]).client, CODE)).resolves.toEqual({
      name: "Ana",
      photoPath: null,
      state: "none",
    });
    await expect(openFriendCode(fakeSupabase([]).client, CODE)).resolves.toBeNull();
    await expect(askByFriendCode(fakeSupabase(false).client, CODE)).resolves.toBe(false);
  });

  it("goes in an address and comes back out of it", () => {
    expect(friendPath(CODE)).toBe(`/amigo/${CODE}`);
    expect(readFriendCode(friendPath(CODE))).toBe(CODE);
    for (const path of ["/amigo", "/amigo/", `/amigo/${CODE}x`, `/amigos/${CODE}`, "/amigos"]) {
      expect(readFriendCode(path), path).toBeNull();
    }
    expect(isFriendPath(friendPath(CODE))).toBe(true);
    expect(isFriendPath("/amigos")).toBe(false);
  });

  it("travels with a message", () => {
    expect(friendMessage("https://x.test/amigo/1")).toMatch(/Ya Quedamos.* https:\/\/x\.test/);
  });
});

describe("the words", () => {
  const now = new Date(2026, 11, 27, 12);

  it("say since when they are friends", () => {
    expect(describeSince(new Date(2026, 11, 27, 9).toISOString(), now)).toBe(
      "Son amigos desde hoy",
    );
    expect(describeSince(new Date(2026, 2, 3, 9).toISOString(), now)).toBe(
      "Son amigos desde el 3 de marzo",
    );
  });

  it("count the Plans they share", () => {
    expect([0, 1, 2].map(countPlansInCommon)).toEqual([
      "No comparten ningún Plan",
      "Comparten 1 Plan",
      "Comparten 2 Planes",
    ]);
  });
});

it("says where somebody is known from", () => {
  const from = (plansInCommon: number) => describeWhere({ lastPlan: "Depa", plansInCommon });
  expect(from(1)).toBe("Depa");
  expect(from(2)).toBe("Depa y 1 Plan más");
  expect(from(4)).toBe("Depa y 3 Planes más");
});
