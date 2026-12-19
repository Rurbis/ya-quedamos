import type { ReactNode } from "react";
import { PlanProvider } from "@/components/plan/plan-provider";

// One prerendered page serves every Plan: next.config.ts rewrites /planes/<id>/… to this folder and the
// browser reads the id from the address (ADR-0001).
export default function PlanLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <PlanProvider>{children}</PlanProvider>;
}
