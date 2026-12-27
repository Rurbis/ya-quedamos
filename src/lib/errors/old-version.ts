/*
 * The app can stay open for days. When a new version is published the files of the old one go away, and
 * a screen that had not been opened yet cannot load. Reloading brings the new version.
 */

export const RELOADED_AT_KEY = "yq-reloaded-at";
export const RELOAD_AGAIN_AFTER_MS = 60_000;

/** The name that the loader of Turbopack gives to its error. */
export const isMissingFile = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "name" in error && error.name === "ChunkLoadError";

/** Whether the app may reload by itself now. If the file is still missing after that, the person decides. */
export function mayReload(now: number = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
    if (now - last < RELOAD_AGAIN_AFTER_MS) return false;
    sessionStorage.setItem(RELOADED_AT_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
