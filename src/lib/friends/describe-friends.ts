import { nameDayInside, toDay } from "@/lib/dates/format-date";

/** "Son amigos desde hoy", "Son amigos desde el 3 de marzo". */
export const describeSince = (since: string, now: Date = new Date()): string =>
  `Son amigos desde ${nameDayInside(toDay(new Date(since)), now)}`;

export function countPlansInCommon(count: number): string {
  if (count === 0) return "No comparten ningún Plan";
  return count === 1 ? "Comparten 1 Plan" : `Comparten ${count} Planes`;
}

/** The color of somebody out of a Plan: always the same one, whoever looks. */
export const personColor = (personId: string): number => parseInt(personId.slice(0, 6), 16) || 0;
