import type { Plan } from "./plans";

/** The ways to put the Plans in order. The first one is how they come. */
export const PLAN_ORDERS = [
  { id: "updated", label: "Último actualizado" },
  { id: "newest", label: "Más recientes" },
  { id: "oldest", label: "Más antiguos" },
  { id: "name", label: "Nombre, de la A a la Z" },
] as const;

export type PlanOrder = (typeof PLAN_ORDERS)[number]["id"];

const STORAGE_KEY = "yq-plan-order";

type Sorted = Pick<Plan, "id" | "name" | "createdAt" | "lastActivityAt">;

const byName = new Intl.Collator("es", { sensitivity: "base", numeric: true });
const time = (date: string) => new Date(date).getTime();

const COMPARE: Record<PlanOrder, (a: Sorted, b: Sorted) => number> = {
  updated: (a, b) => time(b.lastActivityAt) - time(a.lastActivityAt),
  newest: (a, b) => time(b.createdAt) - time(a.createdAt),
  oldest: (a, b) => time(a.createdAt) - time(b.createdAt),
  name: (a, b) => byName.compare(a.name, b.name),
};

/** A new list in that order. Two that tie keep the order that they came in. */
export function sortPlans<T extends Sorted>(plans: readonly T[], order: PlanOrder): T[] {
  return [...plans].sort(COMPARE[order]);
}

/** The one with the latest news, whatever the order: its card is the largest. */
export function findLatest(plans: readonly Sorted[]): string | undefined {
  return sortPlans(plans, "updated")[0]?.id;
}

/** The order that somebody chose on this device. */
export function readPlanOrder(): PlanOrder {
  try {
    const saved = globalThis.localStorage.getItem(STORAGE_KEY);
    return PLAN_ORDERS.find(({ id }) => id === saved)?.id ?? "updated";
  } catch {
    return "updated"; // Storage is blocked.
  }
}

export function rememberPlanOrder(order: PlanOrder): void {
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, order);
  } catch {
    return; // It lasts while the screen is open.
  }
}
