/*
 * Going from one section to the next one by sliding a finger sideways. These functions only decide what
 * a movement means; src/components/ui/use-swipe.ts listens to the finger.
 *
 * Distances are in pixels. A negative one goes to the left, which brings the next section.
 */

/** Before this, a finger has not said yet where it is going. */
const FIRST_MOVE = 10;
/** How much more sideways than up or down it has to go: a page that scrolls is never taken for this. */
const SIDEWAYS = 1.4;

/** Whether the finger is changing section. Null while it has not moved enough to know. */
export function isSwipe(dx: number, dy: number): boolean | null {
  if (Math.hypot(dx, dy) < FIRST_MOVE) return null;
  return Math.abs(dx) > Math.abs(dy) * SIDEWAYS;
}

/** The part of the width that is enough, however slow the finger goes. */
const FAR = 0.3;
/** A quick flick is also enough, in pixels per millisecond, as long as it was not a tremble. */
const QUICK = 0.4;
const FLICK = 24;

/** Which section to go to when the finger leaves: the next one (1), the one before (-1) or none (0). */
export function swipeStep({
  dx,
  speed,
  width,
}: Readonly<{ dx: number; speed: number; width: number }>): -1 | 0 | 1 {
  const isFar = Math.abs(dx) >= width * FAR;
  // One that turned back at the end is somebody who changed their mind.
  const isFlick =
    Math.abs(dx) >= FLICK && Math.abs(speed) >= QUICK && Math.sign(speed) === Math.sign(dx);
  const isReturning = Math.abs(speed) >= QUICK && Math.sign(speed) !== Math.sign(dx);
  if (isReturning || !(isFar || isFlick)) return 0;
  return dx < 0 ? 1 : -1;
}

/** How much the content follows the finger. Where there is no other section, it hardly gives. */
const FOLLOWS = 0.6;
const GIVES = 0.12;

export const swipeOffset = (dx: number, hasMore: boolean): number =>
  dx * (hasMore ? FOLLOWS : GIVES);

/** The thumb of the tabs never leaves the words that it is under, in parts of its own width. */
const LEAN = 0.12;

/** How much the thumb leans to the section that the finger is bringing. */
export const swipeLean = (dx: number, width: number): number =>
  -Math.sign(dx) * Math.min(Math.abs(dx) / (width * FAR), 1) * LEAN;
