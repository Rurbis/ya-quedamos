import type { Metadata } from "next";
import { PlanSettingsScreen } from "@/components/plan/plan-settings-screen";

export const metadata: Metadata = { title: "Ajustes del Plan · Ya Quedamos" };

export default function PlanSettingsPage() {
  return <PlanSettingsScreen />;
}
