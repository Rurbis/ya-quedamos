import type { Device } from "./accounts";
import { callDatabase } from "./plans";

/** Friends for the tests, made with the same functions of the database that the app calls. */

/** What the link of somebody carries. */
export async function friendCode({ client }: Device): Promise<string> {
  const [settings] = await callDatabase(client.rpc("my_friend_settings"));
  return settings?.code ?? "";
}

/** One asks the other, who does not know yet. */
export const askFriend = async (from: Device, to: Device) =>
  callDatabase(from.client.rpc("ask_by_friend_code", { friend_code: await friendCode(to) }));

/** If both ask, they are friends at once. */
export async function becomeFriends(one: Device, other: Device) {
  await askFriend(one, other);
  await askFriend(other, one);
}

/** An admin invites somebody they can reach: a friend, or somebody of another Plan. */
export const invitePerson = (admin: Device, planId: string, person: Device) =>
  callDatabase(admin.client.rpc("invite_person", { plan_id: planId, person_id: person.userId }));
