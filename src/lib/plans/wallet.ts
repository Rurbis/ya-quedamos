/*
 * The card holder of "Tus Planes" (SPEC-plans §3). The card in the middle of the screen shows whole and
 * the others wait above and below it, each one showing less the farther it is. Every card lies on top
 * of the one before it, so what shows of a covered card is always its top, where the name is.
 *
 * The cards follow the scroll all the time, without stopping at any of them. Only when the list is let
 * go does it rest on one (settleOn).
 */

/**
 * How much of a covered card shows, from the nearest to the farthest. Past these, nothing. On a common
 * phone (664 px between the bars of its browser) the nearest one still has the 44 px of a finger.
 */
const PEEKS = [1, 0.82, 0.64, 0.46, 0.31, 0.19, 0.11, 0.06] as const;
const ALL_PEEKS = PEEKS.reduce((total, part) => total + part, 0);

/** How many cards on each side of the middle one are worth drawing. */
export const WALLET_REACH = PEEKS.length + 1;

export type Wallet = {
  /** The height of a card. All of them measure the same. */
  height: number;
  /** The space under the card that shows whole. */
  gap: number;
  /** Where the top of the card in the middle goes, from the top of the stage. */
  lead: number;
  /**
   * Where the first card starts, when what is above the list is too short for it to be in the middle.
   * The following ones get there little by little.
   */
  start?: number;
  /** The height that there is for all of it. */
  stage: number;
};

/**
 * Where the cards rest, measured from the one in the middle: the first number is for the farthest one
 * above, and the last one for those that wait out of sight below.
 */
function restingPlaces({ height, gap, lead, stage }: Wallet): number[] {
  const step = height + gap;
  const share = (room: number) => Math.min(Math.max(room, 0) / ALL_PEEKS, step);
  const above = share(lead);
  const below = share(stage - lead - step);

  const places = [0];
  let top = 0;
  for (const part of PEEKS) places.unshift((top -= part * above));
  places.unshift(top); // Hidden under the first one that shows.
  top = step;
  places.push(top);
  for (const part of PEEKS) places.push((top += part * below));
  places[places.length - 1] = Math.max(top, stage - lead);
  return places;
}

/**
 * How fast the places change at each one, so that a card never brakes on its way: a curve that goes
 * through all of them without turning back (Fritsch and Carlson, 1980).
 */
function speeds(places: readonly number[]): number[] {
  const steps = places.slice(1).map((place, index) => place - (places[index] ?? 0));
  return places.map((_, index) => {
    const before = steps[index - 1] ?? 0;
    const after = steps[index] ?? 0;
    return before <= 0 || after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

/** How much lower the middle can be at each card than at the one before, as a part of its height. */
const DESCENT = 0.28;

/**
 * Where the top of each card goes when the list is at `position`: 2 is the third card in the middle,
 * and 2.5 is halfway to the fourth one.
 */
export function placeCards(wallet: Wallet, position: number): (index: number) => number {
  const start = wallet.start ?? wallet.lead;
  const lead = Math.min(wallet.lead, start + Math.max(position, 0) * wallet.height * DESCENT);
  const places = restingPlaces({ ...wallet, lead });
  const speed = speeds(places);
  const end = places.length - 1;
  return (index) => {
    const at = Math.min(Math.max(index - position + WALLET_REACH, 0), end);
    const from = Math.min(Math.floor(at), end - 1);
    const t = at - from;
    const [a = 0, b = 0] = [places[from], places[from + 1]];
    const [out = 0, into = 0] = [speed[from], speed[from + 1]];
    const curve =
      (1 + 2 * t) * (1 - t) ** 2 * a +
      t * (1 - t) ** 2 * out +
      t * t * (3 - 2 * t) * b +
      t * t * (t - 1) * into;
    return lead + curve;
  };
}

/** The last position: the one before the last card in the middle, and the last one whole under it. */
export const lastPosition = (count: number) => Math.max(count - 2, 0);

/** Less than this, and the list goes back to the card where it was. */
const PUSH = 0.2;

/** The card to rest on when the list is let go, or null when it already rests on one. */
export function settleOn(position: number, direction: number): number | null {
  const nearest = Math.round(position);
  if (Math.abs(position - nearest) < 0.01) return null;
  // It ends the way it was going, instead of taking back what the finger moved.
  if (direction > 0) return Math.floor(position + 1 - PUSH);
  return direction < 0 ? Math.ceil(position - 1 + PUSH) : nearest;
}
