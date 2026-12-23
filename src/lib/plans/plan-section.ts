import { countMissingPayments, type Plan } from "./plans";

/** The sections of the list of Plans, in the order they show, and how the address says each one. */
const ADDRESSES = {
  open: null,
  settled: "ya-quedaron",
  archived: "archivados",
  trash: "papelera",
} as const;

export type PlanSection = keyof typeof ADDRESSES;
export const PLAN_SECTIONS = Object.keys(ADDRESSES) as PlanSection[];

/** Which section an address asks for ("?ver="). Without one it knows, the first. */
export const readSection = (wanted: string | null): PlanSection =>
  PLAN_SECTIONS.find((section) => wanted !== null && ADDRESSES[section] === wanted) ?? "open";

export function sectionPath(section: PlanSection): string {
  const address = ADDRESSES[section];
  return address === null ? "/planes" : `/planes?ver=${address}`;
}

/**
 * Open, but with nothing left to pay nor to confirm. It can still change: the next expense makes it
 * pending again. A Plan with one person has nobody to settle with, so it does not count yet.
 */
function isSettled(plan: Plan): boolean {
  return (
    plan.hasMovements &&
    plan.members.length > 1 &&
    plan.pendingSettlements.length === 0 &&
    countMissingPayments(plan) === 0
  );
}

/** Where a Plan is. It moves by itself when its accounts change. */
export function sectionOf(plan: Plan): PlanSection {
  if (plan.status === "trashed") return "trash";
  if (plan.status === "archived") return "archived";
  return isSettled(plan) ? "settled" : "open";
}
