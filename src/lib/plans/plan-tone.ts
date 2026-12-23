/** The colors that a Plan's card can have. Each one is a gradient of src/styles/tokens.css. */
export const PLAN_TONES = ["blue", "green", "orange", "pink", "teal", "night"] as const;

export type PlanTone = (typeof PLAN_TONES)[number];

/**
 * The color of a Plan. It comes out of its id, so it never changes and everybody in the Plan sees the
 * same one, without storing anything. (FNV-1a: ids that look alike still get different colors.)
 */
export function planTone(id: string): PlanTone {
  let hash = 0x811c9dc5;
  for (const letter of id) hash = Math.imul(hash ^ (letter.codePointAt(0) ?? 0), 0x01000193);
  return PLAN_TONES[(hash >>> 0) % PLAN_TONES.length] ?? "blue";
}
