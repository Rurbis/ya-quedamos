"use client";

import { useLayoutEffect } from "react";
import { applyThemePreference, readStoredThemePreference } from "@/lib/theme/theme";

/**
 * In development, React's Strict Mode remount resets <html> to the attributes it manages, which
 * clears the data-theme the inline script set. This puts it back before paint; in production it
 * changes nothing.
 * Source: Next.js guide "Preventing flash before hydration" → Re-applying attributes in development.
 */
export function ThemeKeeper() {
  useLayoutEffect(() => {
    applyThemePreference(readStoredThemePreference(), document.documentElement);
  }, []);

  return null;
}
