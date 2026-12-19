import type { Metadata } from "next";
import { NewPlanScreen } from "@/components/plan/new-plan-screen";
import { TopBar } from "@/components/shell/top-bar";

export const metadata: Metadata = { title: "Nuevo Plan · Ya Quedamos" };

export default function NewPlanPage() {
  return (
    <>
      <TopBar back={{ href: "/planes", label: "tus Planes" }} title="Nuevo Plan" />
      <NewPlanScreen />
    </>
  );
}
