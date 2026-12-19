import type { Metadata } from "next";
import { PlansScreen } from "@/components/plan/plans-screen";

export const metadata: Metadata = { title: "Planes · Ya Quedamos" };

export default function PlansPage() {
  return <PlansScreen />;
}
