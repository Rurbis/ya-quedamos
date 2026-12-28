import { nameDayInside, toDay } from "@/lib/dates/format-date";

/** "Son amigos desde hoy", "Son amigos desde el 3 de marzo". */
export const describeSince = (since: string, now: Date = new Date()): string =>
  `Son amigos desde ${nameDayInside(toDay(new Date(since)), now)}`;

export function countPlansInCommon(count: number): string {
  if (count === 0) return "No comparten ningún Plan";
  return count === 1 ? "Comparten 1 Plan" : `Comparten ${count} Planes`;
}

/** Where somebody is known from: "Depa", "Depa y 1 Plan más". */
export function describeWhere({
  lastPlan,
  plansInCommon,
}: Readonly<{ lastPlan: string; plansInCommon: number }>): string {
  const others = plansInCommon - 1;
  if (others < 1) return lastPlan;
  return `${lastPlan} y ${others === 1 ? "1 Plan más" : `${others} Planes más`}`;
}

/** The color of somebody out of a Plan: always the same one, whoever looks. */
export const personColor = (personId: string): number => parseInt(personId.slice(0, 6), 16) || 0;
