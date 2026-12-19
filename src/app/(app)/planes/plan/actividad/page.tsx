import type { Metadata } from "next";
import { ActivityScreen } from "@/components/activity/activity-screen";

export const metadata: Metadata = { title: "Actividad · Ya Quedamos" };

export default function PlanActivityPage() {
  return <ActivityScreen />;
}
