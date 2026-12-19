export const MAX_NAME_LENGTH = 40;

// Control characters, and the invisible ones that could make a name look empty or like another one:
// soft hyphen, zero-width space, direction marks, separators and the byte order mark.
// Mirrors the rule profiles_display_name_clean of the database.
const UNSEEN = /[\p{Cc}\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/gu;

/** The name as it is stored: no spaces at the ends, doubled or invisible. */
export function cleanDisplayName(text: string): string {
  return text.normalize("NFC").replace(/\s+/g, " ").replace(UNSEEN, "").replace(/ +/g, " ").trim();
}

export type NameProblem = "empty" | "long";

/** What is wrong with a name that cleanDisplayName() already cleaned, if anything. */
export function findNameProblem(name: string, longest = MAX_NAME_LENGTH): NameProblem | null {
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(name)) return "empty";
  return [...name].length > longest ? "long" : null;
}
