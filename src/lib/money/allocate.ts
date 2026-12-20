/**
 * Splits `totalMinor` (an amount in centavos) in proportion to `weights`
 * using the largest-remainder method, so the parts always add up to the total.
 * Ties go to the lower index, so the same input always gives the same result.
 *
 * allocate(10_000, [1, 1, 1]) → [3334, 3333, 3333]
 */
export function allocate(totalMinor: number, weights: readonly (number | bigint)[]): number[] {
  if (!Number.isSafeInteger(totalMinor) || totalMinor < 0) {
    throw new RangeError("totalMinor must be a non-negative safe integer");
  }
  const isWhole = (weight: number | bigint) =>
    typeof weight === "bigint" || Number.isSafeInteger(weight);
  if (weights.length === 0 || weights.some((weight) => !isWhole(weight) || weight < 0)) {
    throw new RangeError("weights must be a non-empty list of non-negative integers");
  }
  // Integer math only: money never goes through floating point. An amount times another one does not
  // fit in a number, so this counts with integers of any size.
  const total = BigInt(totalMinor);
  const sizes = weights.map(BigInt);
  const weightSum = sizes.reduce((sum, size) => sum + size, 0n);
  if (weightSum === 0n) {
    throw new RangeError("at least one weight must be positive");
  }

  const shares = sizes.map((size, index) => {
    const product = total * size;
    return { index, part: Number(product / weightSum), rest: product % weightSum };
  });

  let leftover = totalMinor - shares.reduce((sum, share) => sum + share.part, 0);

  // The sorted copy holds the same share objects, so bumping one updates `shares`.
  const byLargestRest = [...shares].sort((a, b) =>
    a.rest === b.rest ? a.index - b.index : a.rest < b.rest ? 1 : -1,
  );
  for (const share of byLargestRest) {
    if (leftover === 0) break;
    share.part += 1;
    leftover -= 1;
  }
  return shares.map((share) => share.part);
}
