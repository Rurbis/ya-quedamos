import type { Metadata } from "next";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { TopBar } from "@/components/shell/top-bar";

export const metadata: Metadata = { title: "Ajustes · Ya Quedamos" };

// The theme choice works today; profile, notifications and account arrive with their modules.
export default function SettingsPage() {
  return (
    <>
      <TopBar title="Ajustes" />
      <section aria-labelledby="apariencia-title" className="flex flex-col gap-1 px-4 pt-5">
        <h2 id="apariencia-title" className="text-title text-ink">
          Apariencia
        </h2>
        <p className="mb-3 text-body-sm text-ink-muted">
          Automático sigue el tema de tu celular o computadora.
        </p>
        <ThemeSwitcher />
      </section>
    </>
  );
}
