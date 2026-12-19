const DAY = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long" });

const startOfDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;

/** "hoy", "mañana" or "el 26 de diciembre", in the person's own time zone. */
export function describeDay(date: Date, now: Date = new Date()): string {
  const daysAway = startOfDay(date) - startOfDay(now);
  if (daysAway === 0) return "hoy";
  if (daysAway === 1) return "mañana";
  return `el ${DAY.format(date)}`;
}
