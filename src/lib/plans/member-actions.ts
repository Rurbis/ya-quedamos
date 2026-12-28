import type { Member, Plan } from "./plans";

export type MemberAction = "rename" | "promote" | "demote" | "remove";

/**
 * What the person can do with a member of the Plan, so the screen only offers what works. The database
 * has the last word: it checks every one of these again.
 */
export function memberActions(
  { me, createdBy, isReadOnly, members }: Pick<Plan, "me" | "createdBy" | "isReadOnly" | "members">,
  member: Member,
): MemberAction[] {
  if (me.role !== "admin" || isReadOnly || member.status !== "active") return [];
  if (member.userId === null) return ["rename", "remove"];
  if (member.id === me.id) {
    return members.some(({ id, role }) => id !== me.id && role === "admin") ? ["demote"] : [];
  }
  if (member.userId === createdBy) return [];
  return [member.role === "admin" ? "demote" : "promote", "remove"];
}

/** Whether it is another person with an account: then they have a profile, and can be a friend. */
export const isSomebodyElse = ({ me }: Pick<Plan, "me">, { id, userId }: Member): boolean =>
  userId !== null && id !== me.id;

/** What a member is in the Plan, in one line. */
export function describeMember(
  { me, createdBy }: Pick<Plan, "me" | "createdBy">,
  { id, userId, role }: Member,
): string {
  const place =
    userId === null
      ? "Sin cuenta"
      : userId === createdBy
        ? "Creó el Plan"
        : role === "admin"
          ? "Admin"
          : "Miembro";
  return id === me.id ? `Tú · ${place}` : place;
}
