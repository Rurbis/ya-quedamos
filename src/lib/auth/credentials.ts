import * as z from "zod/mini";

const emailSchema = z.email();

/** The email as Supabase stores it, or null when it is not one. */
export function parseEmail(text: string): string | null {
  const result = emailSchema.safeParse(text.trim().toLowerCase());
  return result.success ? result.data : null;
}

export const CODE_LENGTH = 6;

/** The digits of a code typed or pasted with anything else around them. */
export function cleanCode(text: string): string {
  return text.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

/** The same minimum as supabase/config.jsonc, where the server enforces it. */
export const MIN_PASSWORD_LENGTH = 10;
/** bcrypt, which Supabase uses, ignores what goes after this: the server rejects longer ones. */
const MAX_PASSWORD_BYTES = 72;

// The server has no list of its own on the free plan. These are what people reach for when asked for
// ten characters; digits at the end and symbols are ignored when comparing.
const COMMON_WORDS = new Set([
  "administrador",
  "bienvenida",
  "bienvenido",
  "chocolate",
  "contrasena",
  "estrella",
  "football",
  "futbol",
  "iloveyou",
  "letmein",
  "mexico",
  "passw0rd",
  "password",
  "princesa",
  "princess",
  "superman",
  "teamo",
  "teamomucho",
  "tequiero",
  "tequieromucho",
  "welcome",
  "yaquedamos",
]);

const KEYBOARD_ROWS = [
  "abcdefghijklmnopqrstuvwxyz",
  "01234567890123456789",
  "qwertyuiopasdfghjklzxcvbnm",
  "1q2w3e4r5t6y7u8i9o0p",
  "1qaz2wsx3edc4rfv5tgb6yhn",
];

const reversed = (text: string) => [...text].reverse().join("");

/** Lowercase, without accents, spaces or symbols: "Ya Quedamos!" and "yaquedamos" are the same. */
function simplify(text: string): string {
  return text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export type PasswordProblem = "short" | "long" | "common";

/** What is wrong with a new password, if anything. No rules about symbols or capitals. */
export function findPasswordProblem(password: string, email = ""): PasswordProblem | null {
  if ([...password].length < MIN_PASSWORD_LENGTH) return "short";
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return "long";

  const simple = simplify(password);
  const word = simple.replace(/\d+$/, "");
  const isCommon =
    new Set(password.toLowerCase()).size <= 3 ||
    COMMON_WORDS.has(simple) ||
    COMMON_WORDS.has(word) ||
    (simple !== "" &&
      KEYBOARD_ROWS.some((row) => row.includes(simple) || reversed(row).includes(simple))) ||
    (email !== "" && [email, email.split("@")[0] ?? ""].map(simplify).includes(simple));
  return isCommon ? "common" : null;
}
