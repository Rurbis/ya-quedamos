"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  applyThemePreference,
  parseThemePreference,
  readStoredThemePreference,
  storeThemePreference,
  type ThemePreference,
} from "@/lib/theme/theme";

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

function getSnapshot(): ThemePreference {
  return unsavedPreference ?? readStoredThemePreference();
}

// The server cannot know the stored choice; React swaps in the real one right after hydration.
function getServerSnapshot(): ThemePreference {
  return "system";
}

const OPTIONS = [
  { value: "system", label: "Automático", icon: <Monitor aria-hidden /> },
  { value: "light", label: "Claro", icon: <Sun aria-hidden /> },
  { value: "dark", label: "Oscuro", icon: <Moon aria-hidden /> },
] as const;

export function ThemeSwitcher({ className }: Readonly<{ className?: string }>) {
  const preference = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  function choose(value: string) {
    const next = parseThemePreference(value);
    unsavedPreference = storeThemePreference(next) ? null : next;
    // Switch every color in the same frame: without this, controls with color transitions lag behind.
    const root = document.documentElement;
    root.classList.add("yq-theme-switching");
    applyThemePreference(next, root);
    void getComputedStyle(document.body).color; // flush styles while transitions are off
    window.setTimeout(() => root.classList.remove("yq-theme-switching"), 1);
    for (const listener of listeners) listener();
  }

  return (
    <SegmentedControl
      legend="Tema"
      name="theme"
      options={OPTIONS}
      value={preference}
      onValueChange={choose}
      className={className}
    />
  );
}
