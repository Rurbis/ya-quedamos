import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { DemoProvider } from "./demo-provider";

// Two real screens with sample data (SPEC-design-system §5): the list of Plans and one Plan.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppShell current="/planes" plansHref="/diseno/planes">
      <DemoProvider>{children}</DemoProvider>
    </AppShell>
  );
}
