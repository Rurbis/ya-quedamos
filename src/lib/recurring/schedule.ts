/*
 * When a recurring expense is due (SPEC-recurring §3). The database decides when to write one down;
 * these show the same days on the screen. Mirrors private.next_occurrence(), with the same cases in
 * supabase/tests/recurring.test.sql.
 *
 * Days are calendar days as text, "2026-12-21", the same everywhere.
 */

/** Mirrors recurring_expenses_frequency_known. */
export const FREQUENCIES = ["weekly", "fortnightly", "monthly"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const isFrequency = (value: unknown): value is Frequency =>
  FREQUENCIES.some((frequency) => frequency === value);

const MS_PER_DAY = 86_400_000;

function parts(day: string): [year: number, month: number, date: number] {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return [year, month, date];
}

const dayNumber = (day: string) => {
  const [year, month, date] = parts(day);
  return Date.UTC(year, month - 1, date) / MS_PER_DAY;
};

const fromNumber = (number: number) => new Date(number * MS_PER_DAY).toISOString().slice(0, 10);

/** month counts from 1; 13 is January of the next year. */
const dayOf = (year: number, month: number, date: number) =>
  new Date(Date.UTC(year, month - 1, date)).toISOString().slice(0, 10);

const lastDateOf = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The day that many days later, or earlier. */
export const addDays = (day: string, days: number): string => fromNumber(dayNumber(day) + days);

/**
 * The first day after `after` on which it is due.
 * - weekly: the same day of the week as the anchor;
 * - fortnightly: the 15th and the last day of each month;
 * - monthly: the day of the month of the anchor, or the last day when a month is shorter.
 */
export function nextOccurrence(frequency: Frequency, anchor: string, after: string): string {
  const [year, month, date] = parts(after);
  const last = lastDateOf(year, month);

  if (frequency === "weekly") {
    const gap = (((dayNumber(anchor) - dayNumber(after) - 1) % 7) + 7) % 7;
    return addDays(after, 1 + gap);
  }
  if (frequency === "fortnightly") {
    if (date < 15) return dayOf(year, month, 15);
    if (date < last) return dayOf(year, month, last);
    return dayOf(year, month + 1, 15);
  }
  const wanted = parts(anchor)[2];
  if (Math.min(wanted, last) > date) return dayOf(year, month, Math.min(wanted, last));
  const [nextYear, nextMonth] = parts(dayOf(year, month + 1, 1));
  return dayOf(nextYear, nextMonth, Math.min(wanted, lastDateOf(nextYear, nextMonth)));
}

/** The first one on or after that day: what "Siguiente vez" becomes. */
export const firstOnOrAfter = (frequency: Frequency, day: string): string =>
  nextOccurrence(frequency, day, addDays(day, -1));

/**
 * The next one after saving an expense of `spentOn` that repeats: never one before today, because
 * those were written down by hand, or not.
 */
export const nextAfterCreating = (frequency: Frequency, spentOn: string, today: string): string =>
  nextOccurrence(frequency, spentOn, spentOn > today ? spentOn : today);

const MEXICO = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Mexico_City",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The app runs on the time of central Mexico, as private.today_in_mexico() does. */
export const todayInMexico = (now: Date = new Date()): string => MEXICO.format(now);

const WEEKDAYS = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];

export const FREQUENCY_NAMES: Record<Frequency, string> = {
  weekly: "Cada semana",
  fortnightly: "Cada quincena",
  monthly: "Cada mes",
};

/** "Los lunes", "Los días 15 y último de cada mes" or "El día 21 de cada mes". */
export function describeSchedule(frequency: Frequency, anchor: string): string {
  if (frequency === "weekly") {
    return `Los ${WEEKDAYS[new Date(dayNumber(anchor) * MS_PER_DAY).getUTCDay()]}`;
  }
  if (frequency === "fortnightly") return "Los días 15 y último de cada mes";
  const date = parts(anchor)[2];
  if (date === 31) return "El último día de cada mes";
  if (date > 28) return `El día ${date} de cada mes, o el último si el mes es más corto`;
  return `El día ${date} de cada mes`;
}
