"use client";

import { RotateCw } from "lucide-react";
import { usePathname } from "next/navigation";
import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { readPlanId } from "@/lib/plans/plan-path";
import type { Plan } from "@/lib/plans/plans";
import { planQuery } from "./plan-queries";

const PlanContext = createContext<Plan | null>(null);

export function usePlan(): Plan {
  const plan = useContext(PlanContext);
  if (!plan) throw new Error("usePlan needs a PlanProvider above it");
  return plan;
}

const BACK = { href: "/planes", label: "tus Planes" };

/** The same words for a Plan that does not exist and for one of other people (SPEC-plans §4). */
function PlanNotFound() {
  return (
    <>
      <AppTopBar back={BACK} title="Plan" />
      <div className="px-4 pt-4">
        <EmptyState
          ticket="calm"
          title="No encontramos este Plan"
          description="No existe o ya no eres parte de él."
          action={<ButtonLink href={BACK.href}>Ver tus Planes</ButtonLink>}
        />
      </div>
    </>
  );
}

function PlanLoading() {
  return (
    <>
      <AppTopBar back={BACK} />
      <div className="flex flex-col gap-3.5 px-4 pt-4">
        <Skeleton className="h-57 rounded-lg" />
        <ListSkeleton label="Cargando el Plan" />
      </div>
    </>
  );
}

function LoadedPlan({ planId, children }: Readonly<{ planId: string; children: ReactNode }>) {
  const query = planQuery(planId);
  const { data: plan, error } = useQuery(query);

  if (plan) return <PlanContext value={plan}>{children}</PlanContext>;
  if (plan === null) return <PlanNotFound />;
  if (error === undefined) return <PlanLoading />;
  return (
    <>
      <AppTopBar back={BACK} title="Plan" />
      <ErrorState
        title="No pudimos abrir el Plan"
        description={describeError(error)}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => void queryCache.load(query)}
          >
            Reintentar
          </Button>
        }
      />
    </>
  );
}

/** Loads the Plan that the address is about, for the screens under it. */
export function PlanProvider({ children }: Readonly<{ children: ReactNode }>) {
  const planId = readPlanId(usePathname());
  if (planId === null) return <PlanNotFound />;
  return (
    <LoadedPlan key={planId} planId={planId}>
      {children}
    </LoadedPlan>
  );
}
