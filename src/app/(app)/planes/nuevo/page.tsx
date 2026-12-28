import type { Metadata } from "next";
import { NewPlanScreen } from "@/components/plan/new-plan-screen";
import { AppTopBar } from "@/components/shell/app-top-bar";

export const metadata: Metadata = { title: "Nuevo Plan · Ya Quedamos" };

export default function NewPlanPage() {
  return (
    <>
      <AppTopBar back={{ href: "/planes", label: "tus Planes" }} title="Nuevo Plan" />
      <NewPlanScreen />
    </>
  );
}
