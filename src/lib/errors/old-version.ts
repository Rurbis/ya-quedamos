/*
 * The app can stay open for days. When a new version is published the files of the old one go away, and
 * a screen that had not been opened yet cannot load. Reloading brings the new version.
 */

const STORAGE_KEY = "yq-reloaded-at";
const AGAIN_AFTER_MS = 60_000;

/** The name that the loader of Turbopack gives to its error. */
export const isMissingFile = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "name" in error && error.name === "ChunkLoadError";

/** Whether the app may reload by itself now. If the file is still missing after that, the person decides. */
export function mayReload(now: number = Date.now()): boolean {
  try {
    const last = Number(sessionStorage.getItem(STORAGE_KEY) ?? 0);
    if (now - last < AGAIN_AFTER_MS) return false;
    sessionStorage.setItem(STORAGE_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}
