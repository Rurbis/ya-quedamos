/** Where people land after signing in, unless they had asked for another screen. */
export const HOME_PATH = "/planes";

const RETURN_PARAM = "regreso";
const STORAGE_KEY = "yq-return";
const BASE = "https://app.invalid";
/** Going back to these after signing in would loop. */
const SIGN_IN_SCREENS = /^\/(entrar|crear-cuenta|contrasena|bienvenida)(\/|$)/;

/**
 * Only screens of this app are valid destinations: anything else could send somebody who has just
 * signed in to a copy of the app made to steal from them.
 * https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html
 */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value?.startsWith("/") || !URL.canParse(value, BASE)) return HOME_PATH;
  const url = new URL(value, BASE);
  try {
    decodeURI(url.pathname);
  } catch {
    return HOME_PATH;
  }
  if (url.origin !== BASE || SIGN_IN_SCREENS.test(url.pathname)) return HOME_PATH;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Adds the screen to go back to, e.g. "/entrar?regreso=%2Fajustes". */
export function withReturnPath(path: string, returnPath: string): string {
  if (returnPath === HOME_PATH) return path;
  return `${path}?${new URLSearchParams({ [RETURN_PARAM]: returnPath })}`;
}

/** Reads it from a query string such as window.location.search. */
export function readReturnPath(search: string): string {
  return safeReturnPath(new URLSearchParams(search).get(RETURN_PARAM));
}

/** Google only returns to addresses registered word by word, so the path waits in this tab. */
export function rememberReturnPath(path: string): void {
  try {
    globalThis.sessionStorage.setItem(STORAGE_KEY, path);
  } catch {
    return; // Storage is blocked: the person lands on the home of the app.
  }
}

export function takeReturnPath(): string {
  try {
    const path = globalThis.sessionStorage.getItem(STORAGE_KEY);
    globalThis.sessionStorage.removeItem(STORAGE_KEY);
    return safeReturnPath(path);
  } catch {
    return HOME_PATH;
  }
}
