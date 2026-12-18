/**
 * Light / dark theme preference. "system" follows the device through CSS alone (src/styles/tokens.css);
 * a manual choice is stored on the device and applied as data-theme on <html>.
 *
 * Pattern from the Next.js guide "Preventing flash before hydration" → Themes:
 * node_modules/next/dist/docs/app/guides/preventing-flash-before-hydration.md
 */

export const THEME_STORAGE_KEY = "yq-theme";

export const THEME_PREFERENCES = ["system", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

const THEME_ATTRIBUTE = "data-theme";

export function parseThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export function applyThemePreference(
  preference: ThemePreference,
  root: Pick<Element, "setAttribute" | "removeAttribute">,
): void {
  if (preference === "system") {
    root.removeAttribute(THEME_ATTRIBUTE);
  } else {
    root.setAttribute(THEME_ATTRIBUTE, preference);
  }
}

/** Storage can throw (blocked cookies, some private modes): then the device decides. */
export function readStoredThemePreference(): ThemePreference {
  try {
    return parseThemePreference(globalThis.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

/** Returns false when the browser refuses to store it; the choice then lasts until the page reloads. */
export function storeThemePreference(preference: ThemePreference): boolean {
  try {
    if (preference === "system") {
      globalThis.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      globalThis.localStorage.setItem(THEME_STORAGE_KEY, preference);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Inline script for <head>: applies a stored manual choice before the first paint, so there is no flash.
 * Plain ES5 with no dependencies, because it runs before any bundle loads. Mirrors the functions above.
 * When the CSP arrives (module `launch`), allow it by its hash.
 */
export const THEME_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){t=null}if(t==="light"||t==="dark")document.documentElement.setAttribute(${JSON.stringify(
  THEME_ATTRIBUTE,
)},t)})()`;
