import type { Metadata } from "next";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { TopBar } from "@/components/shell/top-bar";

export const metadata: Metadata = { title: "Ajustes · Ya Quedamos" };

// The theme choice works today; profile, notifications and account arrive with their modules.
export default function SettingsPage() {
  return (
    <>
      <TopBar title="Ajustes" />
      <div className="flex flex-col gap-3 px-4 pt-4">
        <section
          aria-labelledby="apariencia-title"
          className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-card"
        >
          <h2 id="apariencia-title" className="text-heading text-ink">
            Apariencia
          </h2>
          <p className="text-body-sm text-ink-muted">
            Automático sigue el tema de tu celular o computadora.
          </p>
          <ThemeSwitcher />
        </section>
      </div>
    </>
  );
}
