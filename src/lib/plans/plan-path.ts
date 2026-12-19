const PLAN_PATH = /^\/planes\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/|$)/i;

/** The address of a Plan or of one of its screens, e.g. planPath(id, "ajustes"). */
export function planPath(planId: string, screen?: string): string {
  return screen ? `/planes/${planId}/${screen}` : `/planes/${planId}`;
}

/**
 * Which Plan an address is about. One prerendered page draws every Plan (next.config.ts rewrites them
 * all to it), so the address is the only thing that says which one.
 */
export function readPlanId(pathname: string): string | null {
  return PLAN_PATH.exec(pathname)?.[1]?.toLowerCase() ?? null;
}
