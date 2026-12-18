"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { parseThemePreference, type ThemePreference } from "@/lib/theme/theme";
import { chooseTheme, useTheme } from "./theme-store";

const OPTIONS = [
  { value: "system", label: "Automático", icon: <Monitor aria-hidden /> },
  { value: "light", label: "Claro", icon: <Sun aria-hidden /> },
  { value: "dark", label: "Oscuro", icon: <Moon aria-hidden /> },
] as const;

type ThemeSwitcherProps = {
  /** Called after the theme changes on this device, e.g. to save it in the profile. */
  onChoose?: (preference: ThemePreference) => void;
  className?: string;
};

export function ThemeSwitcher({ onChoose, className }: Readonly<ThemeSwitcherProps>) {
  const preference = useTheme();

  function choose(value: string) {
    const next = parseThemePreference(value);
    chooseTheme(next);
    onChoose?.(next);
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
