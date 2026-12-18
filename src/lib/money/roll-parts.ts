/**
 * Splits a formatted amount into the digits that roll and the text around them, for RollingAmount.
 * Digits are numbered from the right (0 is the last cent), so a digit keeps its place, and its
 * motion, when the amount grows or shrinks on the left.
 */
export type RollPart =
  { kind: "digit"; place: number; digit: number } | { kind: "text"; place: number; text: string };

/** rollParts("$12.5") → text "$", digit 1, digit 2, text ".", digit 5 (places 2, 1, 0) */
export function rollParts(formatted: string): RollPart[] {
  const parts: RollPart[] = [];
  let place = 0;
  for (const character of Array.from(formatted).reverse()) {
    if (character >= "0" && character <= "9") {
      parts.push({ kind: "digit", place, digit: Number(character) });
      place += 1;
      continue;
    }
    const previous = parts.at(-1);
    if (previous?.kind === "text") previous.text = character + previous.text;
    else parts.push({ kind: "text", place, text: character });
  }
  return parts.reverse();
}
