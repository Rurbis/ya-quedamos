import type { Metadata } from "next";
import { InsightsScreen } from "@/components/insights/insights-screen";

export const metadata: Metadata = { title: "Gráficas · Ya Quedamos" };

export default function PlanInsightsPage() {
  return <InsightsScreen />;
}
