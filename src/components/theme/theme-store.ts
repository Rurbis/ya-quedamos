import { useSyncExternalStore } from "react";
import {
  applyThemePreference,
  readStoredThemePreference,
  storeThemePreference,
  type ThemePreference,
} from "@/lib/theme/theme";

/** The theme choice of this device, shared by the switcher and the profile. */

const listeners = new Set<() => void>();
// When the browser refuses to store the choice, it still holds for this visit.
let unsavedPreference: ThemePreference | null = null;

function subscribe(onChange: () => void) {
  // Another tab changed the theme: follow it here too.
  function onStorage() {
    unsavedPreference = null;
    applyThemePreference(readStoredThemePreference(), document.documentElement);
    onChange();
  }
  listeners.add(onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function currentTheme(): ThemePreference {
  return unsavedPreference ?? readStoredThemePreference();
}

// The server cannot know the stored choice; React swaps in the real one right after hydration.
const serverTheme = (): ThemePreference => "system";

export function useTheme(): ThemePreference {
  return useSyncExternalStore(subscribe, currentTheme, serverTheme);
}

export function chooseTheme(preference: ThemePreference): void {
  unsavedPreference = storeThemePreference(preference) ? null : preference;
  // Switch every color in the same frame: without this, controls with color transitions lag behind.
  const root = document.documentElement;
  root.classList.add("yq-theme-switching");
  applyThemePreference(preference, root);
  void getComputedStyle(document.body).color; // flush styles while transitions are off
  window.setTimeout(() => root.classList.remove("yq-theme-switching"), 1);
  for (const listener of listeners) listener();
}

/** The theme on screen right now, for things drawn by others, such as Turnstile. */
export function visibleTheme(): "light" | "dark" {
  const preference = currentTheme();
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
