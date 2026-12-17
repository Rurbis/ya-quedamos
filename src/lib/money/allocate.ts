/**
 * Splits `totalMinor` (an amount in centavos) in proportion to `weights`
 * using the largest-remainder method, so the parts always add up to the total.
 * Ties go to the lower index, so the same input always gives the same result.
 *
 * allocate(10_000, [1, 1, 1]) → [3334, 3333, 3333]
 */
export function allocate(totalMinor: number, weights: readonly number[]): number[] {
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) {
    throw new RangeError("totalMinor must be a non-negative safe integer");
  }
  if (weights.length === 0 || weights.some((w) => !Number.isSafeInteger(w) || w < 0)) {
    throw new RangeError("weights must be a non-empty list of non-negative integers");
  }
  const weightSum = weights.reduce((sum, w) => sum + w, 0);
  if (weightSum === 0) {
    throw new RangeError("at least one weight must be positive");
  }

  // Integer math only: money never goes through floating point.
  const shares = weights.map((weight, index) => {
    const product = totalMinor * weight;
    if (!Number.isSafeInteger(product)) {
      throw new RangeError("amount too large to split safely");
    }
    const rest = product % weightSum;
    return { index, part: (product - rest) / weightSum, rest };
  });

  let leftover = totalMinor - shares.reduce((sum, share) => sum + share.part, 0);

  // The sorted copy holds the same share objects, so bumping one updates `shares`.
  const byLargestRest = [...shares].sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const share of byLargestRest) {
    if (leftover === 0) break;
    share.part += 1;
    leftover -= 1;
  }
  return shares.map((share) => share.part);
}
