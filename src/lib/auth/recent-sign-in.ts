/** One minute less than delete_my_account() allows, so there is time to finish. */
const LIMIT_SECONDS = 14 * 60;

/**
 * Whether this session is recent enough to delete the account, read from the `amr` claim of its token.
 * Only saves the person a failed attempt: the database is the one that decides.
 * https://supabase.com/docs/guides/auth/jwt-fields
 */
export function signedInRecently(amr: unknown, now: number): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((entry: unknown) => {
    if (typeof entry !== "object" || entry === null || !("timestamp" in entry)) return false;
    return typeof entry.timestamp === "number" && now / 1000 - entry.timestamp < LIMIT_SECONDS;
  });
}
