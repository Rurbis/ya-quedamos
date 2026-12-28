import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { sendPushesSoon } from "@/lib/push/send-soon";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

/*
 * Friends (SPEC-friends). The database decides who sees whom and what each one can do: these functions
 * only ask, and throw what it refuses. describeError() puts it into words.
 */

type Client = SupabaseClient<Database>;

export type Friend = { id: string; name: string; photoPath: string | null; since: string };

export async function loadFriends(client: Client): Promise<Friend[]> {
  const rows = await answer(client.rpc("my_friends"));
  return rows.map(({ id, name, photo_path, friends_since }) => ({
    id,
    name,
    photoPath: photo_path,
    since: friends_since,
  }));
}

export type FriendRequest = {
  id: string;
  /** The person on the other side. */
  personId: string;
  name: string;
  photoPath: string | null;
  plansInCommon: number;
};
export type FriendRequests = { received: FriendRequest[]; sent: FriendRequest[] };

/** Those that wait for an answer. One that was ignored still is among the sent ones: nobody is told. */
export async function loadFriendRequests(client: Client): Promise<FriendRequests> {
  const rows = await answer(client.rpc("my_friend_requests"));
  const read = (isMine: boolean) =>
    rows
      .filter((row) => row.is_mine === isMine)
      .map(({ id, person_id, name, photo_path, plans_in_common }) => ({
        id,
        personId: person_id,
        name,
        photoPath: photo_path,
        plansInCommon: plans_in_common,
      }));
  return { received: read(false), sent: read(true) };
}

export type FriendSuggestion = {
  id: string;
  name: string;
  photoPath: string | null;
  plansInCommon: number;
  /** The Plan with the latest news of those where both appear. */
  lastPlan: string;
  /** The request that waits, once they were asked. */
  requestId: string | null;
};

const suggestionSchema = z.object({
  id: z.string(),
  name: z.string(),
  photo_path: z.nullable(z.string()),
  plans_in_common: z.number(),
  last_plan: z.string(),
  request_id: z.nullable(z.string()),
});

/** People of one's own Plans who are not friends yet, first those one shares more with. */
export async function loadFriendSuggestions(client: Client): Promise<FriendSuggestion[]> {
  const rows = await answer(client.rpc("friend_suggestions"));
  return rows.map((row) => {
    const read = suggestionSchema.parse(row);
    return {
      id: read.id,
      name: read.name,
      photoPath: read.photo_path,
      plansInCommon: read.plans_in_common,
      lastPlan: read.last_plan,
      requestId: read.request_id,
    };
  });
}

/** What somebody is to whoever looks. "blocked": by whoever looks; the other way is never told. */
const personState = z.enum(["none", "sent", "received", "friends", "blocked"]);
export type PersonState = z.infer<typeof personState>;

const profileSchema = z.object({
  name: z.string(),
  photo_path: z.nullable(z.string()),
  state: personState,
  request_id: z.nullable(z.string()),
  takes_requests: z.boolean(),
  friends_since: z.nullable(z.string()),
  plans: z.array(
    z.object({ id: z.string(), name: z.string(), emoji: z.string(), is_archived: z.boolean() }),
  ),
});

export type SharedPlan = { id: string; name: string; emoji: string; isArchived: boolean };

export type PersonProfile = {
  name: string;
  photoPath: string | null;
  state: PersonState;
  /** The request that waits, sent or received. */
  requestId: string | null;
  takesRequests: boolean;
  friendsSince: string | null;
  /** Only those they share: the others are nobody else's business. */
  plans: SharedPlan[];
};

/** Null when there is nothing between them, as if that person did not exist. */
export async function loadPerson(client: Client, personId: string): Promise<PersonProfile | null> {
  const [row] = await answer(client.rpc("person_profile", { person_id: personId }));
  if (!row) return null;
  const read = profileSchema.parse(row);
  return {
    name: read.name,
    photoPath: read.photo_path,
    state: read.state,
    requestId: read.request_id,
    takesRequests: read.takes_requests,
    friendsSince: read.friends_since,
    plans: read.plans.map(({ is_archived, ...plan }) => ({ ...plan, isArchived: is_archived })),
  };
}

// ── Asking and answering ────────────────────────────────────────────────────────────────────────

/** "friends" when the other person had asked first. */
export async function askToBeFriends(client: Client, personId: string): Promise<PersonState> {
  const state = await answer(client.rpc("ask_to_be_friends", { person_id: personId }));
  sendPushesSoon(client);
  return personState.parse(state);
}

export async function answerFriendRequest(client: Client, requestId: string, accept: boolean) {
  await answer(client.rpc("answer_friend_request", { request_id: requestId, accept }));
  if (accept) sendPushesSoon(client);
}

export async function cancelFriendRequest(client: Client, requestId: string) {
  await answer(client.rpc("cancel_friend_request", { request_id: requestId }));
}

export async function removeFriend(client: Client, personId: string) {
  await answer(client.rpc("remove_friend", { person_id: personId }));
}

// ── One's own link ──────────────────────────────────────────────────────────────────────────────

export type FriendSettings = {
  /** What one's link and QR code carry. */
  code: string;
  takesRequests: boolean;
};

export async function loadFriendSettings(client: Client): Promise<FriendSettings> {
  const [row] = await answer(client.rpc("my_friend_settings"));
  const { code, takes_requests } = z
    .object({ code: z.string(), takes_requests: z.boolean() })
    .parse(row);
  return { code, takesRequests: takes_requests };
}

/** The link they had stops working at once. */
export const renewFriendCode = (client: Client): Promise<string> =>
  answer(client.rpc("renew_friend_code"));

export async function setTakesRequests(client: Client, takes: boolean) {
  await answer(client.rpc("set_takes_requests", { takes }));
}

const cardSchema = z.object({
  name: z.string(),
  photo_path: z.nullable(z.string()),
  state: z.enum(["self", ...personState.options]),
});
/** Whose link it is. */
export type FriendCard = {
  name: string;
  photoPath: string | null;
  state: PersonState | "self";
};

/** Null when the link does not work, whatever the reason. */
export async function openFriendCode(client: Client, code: string): Promise<FriendCard | null> {
  const [row] = await answer(client.rpc("open_friend_code", { friend_code: code }));
  if (!row) return null;
  const { name, photo_path, state } = cardSchema.parse(row);
  return { name, photoPath: photo_path, state };
}

/** False when the link stopped working in the meantime. */
export async function askByFriendCode(client: Client, code: string): Promise<boolean> {
  const asked = await answer(client.rpc("ask_by_friend_code", { friend_code: code }));
  sendPushesSoon(client);
  return asked;
}

// ── Blocking ────────────────────────────────────────────────────────────────────────────────────

export type BlockedPerson = { id: string; name: string };

export async function loadBlocks(client: Client): Promise<BlockedPerson[]> {
  const rows = await answer(client.rpc("my_blocks"));
  return rows.map(({ id, name }) => ({ id, name }));
}

export async function blockPerson(client: Client, personId: string) {
  await answer(client.rpc("block_person", { person_id: personId }));
}

export async function unblockPerson(client: Client, personId: string) {
  await answer(client.rpc("unblock_person", { person_id: personId }));
}
