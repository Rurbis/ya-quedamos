/*
 * The card holder of "Tus Planes" (SPEC-plans §3). One card shows whole and the others wait above and
 * below it: the nearest ones show their name, and each one farther shows less. Every card lies on top of
 * the one before it, so what shows of a covered card is always its top, where the name is.
 */

/** How much of a covered card shows, from the nearest to the farthest. Past these, nothing. */
const PEEKS = [1, 0.7, 0.42, 0.24, 0.13, 0.07] as const;

/** How many cards on each side of the whole one are worth drawing. */
export const WALLET_REACH = PEEKS.length + 1;

export type Wallet = {
  /** The height of each card, in the order of the list. */
  heights: readonly number[];
  /** The space under the card that shows whole. */
  gap: number;
  /** The height that there is for all of it. */
  stage: number;
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** How much shows of each card near the whole one when that one is at rest, as [index, height]. */
function showing({ heights, gap, stage }: Wallet, whole: number): Map<number, number> {
  const height = heights[whole] ?? 0;
  const above = PEEKS.slice(0, whole);
  const below = PEEKS.slice(0, Math.max(heights.length - 1 - whole, 0));
  // At the ends of the list one side has fewer cards: the others share what it leaves.
  const room = Math.max(stage - height - (below.length > 0 ? gap : 0), 0);
  const peek = room / Math.max(sum(above) + sum(below), 1);

  const parts = new Map([[whole, height + gap]]);
  const add = (index: number, part: number) =>
    parts.set(index, Math.min(part * peek, (heights[index] ?? 0) + gap));
  above.forEach((part, step) => add(whole - 1 - step, part));
  below.forEach((part, step) => add(whole + 1 + step, part));
  return parts;
}

/** Where the top of each card near the whole one is, from the top of the stage. */
function topsAt(wallet: Wallet, whole: number): (index: number) => number {
  const parts = showing(wallet, whole);
  const tops = new Map<number, number>();
  let top = 0;
  for (const index of [...parts.keys()].sort((a, b) => a - b)) {
    tops.set(index, top);
    top += parts.get(index) ?? 0;
  }
  // The far ones wait out of sight: under the first card, or past the end of the stage.
  return (index) => tops.get(index) ?? (index < whole ? 0 : Math.max(top, wallet.stage));
}

/** Stays a little on each card before it goes on to the next one, so a card at rest shows whole. */
export function easeStep(progress: number): number {
  const REST = 0.12;
  const t = Math.min(Math.max((progress - REST) / (1 - 2 * REST), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * Where each card goes when the list is at `position`: 2 is the third card whole, and 2.5 is halfway
 * to the fourth one.
 */
export function placeCards(wallet: Wallet, position: number): (index: number) => number {
  const last = Math.max(wallet.heights.length - 1, 0);
  const at = Math.min(Math.max(position, 0), last);
  const from = Math.floor(at);
  const progress = easeStep(at - from);
  const before = topsAt(wallet, from);
  if (progress === 0) return before;
  const after = topsAt(wallet, from + 1);
  return (index) => before(index) + (after(index) - before(index)) * progress;
}

/** The card to rest on after moving that way, or null when it is already on one. */
export function settleOn(position: number, direction: number): number | null {
  const nearest = Math.round(position);
  if (Math.abs(position - nearest) < 0.02) return null;
  // A small push is enough to go on to the next card, and never comes back.
  if (Math.abs(position - nearest) < 0.08) return nearest;
  if (direction > 0) return Math.ceil(position);
  return direction < 0 ? Math.floor(position) : nearest;
}
