const DAY = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long" });
const WEEKDAY = new Intl.DateTimeFormat("es-MX", { weekday: "long" });
const MONTH = new Intl.DateTimeFormat("es-MX", { month: "short" });
const TIME = new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit" });

const startOfDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

const daysBetween = (date: Date, now: Date) => startOfDay(date) - startOfDay(now);

/** "hoy", "mañana" or "el 26 de diciembre", in the person's own time zone. */
export function describeDay(date: Date, now: Date = new Date()): string {
  const daysAway = daysBetween(date, now);
  if (daysAway === 0) return "hoy";
  if (daysAway === 1) return "mañana";
  return `el ${DAY.format(date)}`;
}

/** "Creado hoy", "Creado ayer", "Creado el 23 dic" or, of another year, "Creado el 23 dic 2025". */
export function describeCreation(date: Date, now: Date = new Date()): string {
  const daysAway = daysBetween(date, now);
  if (daysAway === 0) return "Creado hoy";
  if (daysAway === -1) return "Creado ayer";
  const year = date.getFullYear() === now.getFullYear() ? "" : ` ${date.getFullYear()}`;
  return `Creado el ${date.getDate()} ${MONTH.format(date).replace(".", "")}${year}`;
}

/*
 * A day on the calendar, "2026-12-19", is the same one everywhere: it is kept as text, and only turned
 * into a Date of the person's own time zone to name it.
 */

/** The day it is for the person at that moment. */
export function toDay(date: Date = new Date()): string {
  const [year, month, day] = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function fromDay(day: string): Date {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/** "Hoy", "Ayer", "Jueves 17 de diciembre" or "17 de diciembre de 2025". */
export function nameDay(day: string, now: Date = new Date()): string {
  const date = fromDay(day);
  const daysAway = daysBetween(date, now);
  if (daysAway === 0) return "Hoy";
  if (daysAway === -1) return "Ayer";
  if (daysAway === 1) return "Mañana";
  if (date.getFullYear() !== now.getFullYear()) return `${DAY.format(date)} de ${day.slice(0, 4)}`;
  const weekday = WEEKDAY.format(date);
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${DAY.format(date)}`;
}

/** The same, inside a sentence: "hoy", "ayer" or "el 17 de diciembre". */
export function nameDayInside(day: string, now: Date = new Date()): string {
  const name = nameDay(day, now);
  if (/^(Hoy|Ayer|Mañana)$/.test(name)) return name.toLowerCase();
  return `el ${/^\d/.test(name) ? name : DAY.format(fromDay(day))}`;
}

/** "3:45 p.m." */
export const nameTime = (date: Date): string => TIME.format(date);

/** Splits a list that is already in order into its days. */
export function groupByDay<T>(
  items: readonly T[],
  dayOf: (item: T) => string,
): { day: string; items: T[] }[] {
  const groups: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = dayOf(item);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
