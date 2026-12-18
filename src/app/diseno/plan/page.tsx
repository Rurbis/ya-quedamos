import type { Metadata } from "next";
import { AppShell } from "@/components/shell/app-shell";
import { PlanDemo } from "./plan-demo";

// The app shell and a Plan's first viewport with sample data (SPEC-design-system §5, tasks 7–8).
export const metadata: Metadata = {
  title: "Pantalla de un Plan · Sistema de diseño · Ya Quedamos",
  robots: { index: false, follow: false },
};

export default function PlanDemoPage() {
  return (
    <AppShell current="/planes">
      <PlanDemo />
    </AppShell>
  );
}
