import { isFriendPath } from "@/lib/friends/friend-link";
import { isInvitePath } from "@/lib/invitations/invite-link";
import { withReturnPath } from "./return-path";

/** Two doors to the same room: both let in people with and without an account. */
export const SIGN_IN_PATH = "/entrar";
export const SIGN_UP_PATH = "/crear-cuenta";

const STORAGE_KEY = "yq-entry";
/** Where "Crear mi primer Plan" of the landing page leads. */
const FIRST_PLAN_PATH = "/planes/nuevo";

/**
 * Where to send somebody without a session who asked for a screen of the app. Whoever comes from
 * "Crear mi primer Plan" or from the link of somebody, on a device where nobody has signed in, is most
 * likely new.
 */
export function entryPath(returnPath: string, someoneSignedInHere: boolean): string {
  const looksNew =
    !someoneSignedInHere &&
    (returnPath === FIRST_PLAN_PATH || isInvitePath(returnPath) || isFriendPath(returnPath));
  return withReturnPath(looksNew ? SIGN_UP_PATH : SIGN_IN_PATH, returnPath);
}

/** Keeps the door the person used, for the screens that send them back to it (Google, passwords). */
export function rememberDoor(path: string): void {
  try {
    globalThis.sessionStorage.setItem(STORAGE_KEY, path);
  } catch {
    return; // Storage is blocked: they go back to the one to sign in.
  }
}

export function lastDoor(): string {
  try {
    const path = globalThis.sessionStorage.getItem(STORAGE_KEY);
    return path === SIGN_UP_PATH ? SIGN_UP_PATH : SIGN_IN_PATH;
  } catch {
    return SIGN_IN_PATH;
  }
}
