import { currentMembers, MAX_MEMBERS, type Plan } from "./plans";

/** What a Plan that is just starting needs next, and the button that does it. */
export type PlanHint = "invite" | "expense";

/** Inviting is up to the admins, and there is room for so many. */
export const canInvite = (plan: Pick<Plan, "me" | "isReadOnly" | "members">): boolean =>
  plan.me.role === "admin" && !plan.isReadOnly && currentMembers(plan).length < MAX_MEMBERS;

/** One at a time: first the people, then what they spend. Null once there is nothing to say. */
export function nextHint(
  plan: Pick<Plan, "me" | "isReadOnly" | "members" | "joinRequests" | "hasMovements">,
): PlanHint | null {
  // Somebody at the door goes first: PlanAttention already asks for an answer.
  if (plan.isReadOnly || plan.joinRequests.length > 0) return null;
  if (currentMembers(plan).length > 1) return plan.hasMovements ? null : "expense";
  return canInvite(plan) ? "invite" : null;
}

const STORAGE_KEY = "yq-hints";
/** Enough for the Plans of today. The oldest ones have what they needed, or nobody opens them. */
const REMEMBERED = 60;

function readClosed(): string[] {
  try {
    const saved: unknown = JSON.parse(globalThis.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((entry) => typeof entry === "string") : [];
  } catch {
    return []; // Storage is blocked, or somebody wrote something else there.
  }
}

const nameOf = (planId: string, hint: PlanHint) => `${hint}:${planId}`;

/** Whether this person already closed or followed it on this device. */
export const isHintClosed = (planId: string, hint: PlanHint): boolean =>
  readClosed().includes(nameOf(planId, hint));

export function closeHint(planId: string, hint: PlanHint): void {
  const name = nameOf(planId, hint);
  const closed = [name, ...readClosed().filter((entry) => entry !== name)].slice(0, REMEMBERED);
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(closed));
  } catch {
    return; // It stays closed while the screen is open.
  }
}
