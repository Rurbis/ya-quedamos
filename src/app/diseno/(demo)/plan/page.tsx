import type { Metadata } from "next";
import { PlanScreen } from "./plan-screen";

export const metadata: Metadata = { title: "Viaje a la playa · Sistema de diseño · Ya Quedamos" };

export default function PlanDemoPage() {
  return <PlanScreen />;
}
