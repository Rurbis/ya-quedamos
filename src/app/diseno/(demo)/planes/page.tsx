import type { Metadata } from "next";
import { PlansScreen } from "./plans-screen";

export const metadata: Metadata = { title: "Tus Planes · Sistema de diseño · Ya Quedamos" };

export default function PlansDemoPage() {
  return <PlansScreen />;
}
