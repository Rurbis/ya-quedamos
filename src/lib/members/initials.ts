/** Member palette from DESIGN.md, in the order colors are handed out as people join a Plan. */
export const MEMBER_COLORS = ["orange", "green", "pink", "blue", "yellow", "purple"] as const;
export type MemberColor = (typeof MEMBER_COLORS)[number];

/** Color for the member who joined in position `index` (0 = the creator). */
export function memberColor(index: number): MemberColor {
  const safe = Number.isInteger(index) ? index : 0;
  const position = ((safe % MEMBER_COLORS.length) + MEMBER_COLORS.length) % MEMBER_COLORS.length;
  return MEMBER_COLORS[position] ?? "orange";
}

// Intl.Segmenter reached Firefox only in version 125 (2024): older browsers fall back to code points.
const segmenter =
  typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter("es-MX", { granularity: "grapheme" })
    : null;

function firstGrapheme(word: string): string {
  if (!segmenter) return Array.from(word)[0] ?? "";
  const [first] = segmenter.segment(word);
  return first?.segment ?? "";
}

/** "Ana García" → "AG". Splits by user-perceived characters, so accents and emoji stay whole. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words
    .slice(0, 2)
    .map((word) => firstGrapheme(word).toLocaleUpperCase("es-MX"))
    .join("");
  return letters || "?";
}
