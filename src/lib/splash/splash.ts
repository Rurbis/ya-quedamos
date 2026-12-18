/**
 * The app's entrance plays once per visit (browser session). The flag lives in sessionStorage and, as
 * data-yq-opened on <html>, hides the entrance through CSS (src/styles/motion.css).
 */

export const SPLASH_STORAGE_KEY = "yq-opened";
const OPENED_ATTRIBUTE = "data-yq-opened";

/** Blocked storage counts as "seen": better no entrance than one on every screen. */
export function hasOpened(): boolean {
  try {
    return globalThis.sessionStorage.getItem(SPLASH_STORAGE_KEY) !== null;
  } catch {
    return true;
  }
}

/** Returns false when the browser refuses to store it; the attribute still holds for this page. */
export function markOpened(root: Pick<Element, "setAttribute">): boolean {
  root.setAttribute(OPENED_ATTRIBUTE, "");
  try {
    globalThis.sessionStorage.setItem(SPLASH_STORAGE_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

/**
 * Inline script for <head>: hides an entrance already seen before the first paint. Plain ES5 with no
 * dependencies, because it runs before any bundle loads. Mirrors hasOpened().
 */
export const SPLASH_SCRIPT = `(function(){var s="1";try{s=sessionStorage.getItem(${JSON.stringify(
  SPLASH_STORAGE_KEY,
)})}catch(e){s="1"}if(s!==null)document.documentElement.setAttribute(${JSON.stringify(
  OPENED_ATTRIBUTE,
)},"")})()`;

/** Spread on the card where the entrance lands: the violet screen shrinks into it. */
export const SPLASH_TARGET = { "data-yq-splash-target": "" } as const;
export const SPLASH_TARGET_SELECTOR = "[data-yq-splash-target]";
