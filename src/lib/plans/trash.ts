/** How long a deleted Plan waits in the trash. The database empties it (run_daily_tasks). */
export const TRASH_DAYS = 30;

const DAY_MS = 86_400_000;

/** "Se borra en 12 días". The daily task takes it the first time it runs after its last day. */
export function describeTrashed(trashedAt: string, now: Date = new Date()): string {
  const leaves = new Date(trashedAt).getTime() + TRASH_DAYS * DAY_MS;
  const days = Math.min(Math.ceil((leaves - now.getTime()) / DAY_MS), TRASH_DAYS);
  if (days <= 0) return "Se borra hoy";
  return days === 1 ? "Se borra en 1 día" : `Se borra en ${days} días`;
}
