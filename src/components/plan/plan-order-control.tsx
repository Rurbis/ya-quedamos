"use client";

import { ArrowDownUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { RadioList } from "@/components/ui/radio-list";
import {
  PLAN_ORDERS,
  readPlanOrder,
  rememberPlanOrder,
  sortPlans,
  type PlanOrder,
} from "@/lib/plans/plan-order";
import type { Plan } from "@/lib/plans/plans";

/** The order that this device remembers, and how to change it. */
export function usePlanOrder() {
  const [order, setOrder] = useState<PlanOrder>(readPlanOrder);
  return {
    order,
    choose(next: PlanOrder) {
      setOrder(next);
      rememberPlanOrder(next);
    },
    sort: (plans: readonly Plan[]) => sortPlans(plans, order),
  };
}

const isOrder = (value: string): value is PlanOrder => PLAN_ORDERS.some(({ id }) => id === value);

/** Says how the Plans are ordered, and opens the other ways. */
export function PlanOrderControl({
  order,
  onChoose,
}: Readonly<{ order: PlanOrder; onChoose: (order: PlanOrder) => void }>) {
  const [open, setOpen] = useState(false);
  const current = PLAN_ORDERS.find(({ id }) => id === order);
  return (
    <>
      <Button
        size="sm"
        variant="quiet"
        icon={<ArrowDownUp aria-hidden />}
        onClick={() => setOpen(true)}
        className="-ml-4"
      >
        <span className="sr-only">Ordenados por: </span>
        {current?.label}
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Ordenar tus Planes"
        footer={
          <Button block onClick={() => setOpen(false)}>
            Listo
          </Button>
        }
      >
        <RadioList
          legend="Primero"
          options={PLAN_ORDERS.map(({ id, label }) => ({ value: id, label }))}
          value={order}
          onValueChange={(value) => {
            if (isOrder(value)) onChoose(value);
          }}
        />
      </Sheet>
    </>
  );
}
