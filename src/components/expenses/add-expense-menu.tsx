"use client";

import { Layers, Receipt } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AddMenu, AddMenuItem } from "@/components/shell/add-menu";
import { Sheet } from "@/components/ui/dialog";
import { ListRow } from "@/components/ui/list";
import { planPath } from "@/lib/plans/plan-path";
import { currentMembers, type Plan } from "@/lib/plans/plans";
import { ExpenseSheet } from "./expense-sheet";

/** The "+" of "Tus Planes". With several Plans open, it asks first which one the expense is for. */
export function AddExpenseMenu({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const router = useRouter();
  const [choosing, setChoosing] = useState(false);
  const [planId, setPlanId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const plan = plans.find(({ id }) => id === planId);
  const [onlyPlan] = plans;

  function addTo({ id }: Plan) {
    setChoosing(false);
    setPlanId(id);
    setAdding(true);
  }

  return (
    <>
      <AddMenu>
        <AddMenuItem
          icon={<Receipt />}
          onSelect={() => (onlyPlan && plans.length === 1 ? addTo(onlyPlan) : setChoosing(true))}
        >
          Agregar gasto
        </AddMenuItem>
        <AddMenuItem icon={<Layers />} onSelect={() => router.push("/planes/nuevo")}>
          Crear un Plan
        </AddMenuItem>
      </AddMenu>
      <Sheet open={choosing} onOpenChange={setChoosing} title="¿En qué Plan?">
        <ul className="divide-y divide-line">
          {plans.map((option) => {
            const count = currentMembers(option).length;
            return (
              <ListRow
                key={option.id}
                leading={
                  <span
                    aria-hidden
                    className="flex size-11 items-center justify-center rounded-full bg-panel text-[1.375rem]"
                  >
                    {option.emoji}
                  </span>
                }
                title={option.name}
                description={count === 1 ? "1 persona" : `${count} personas`}
                onSelect={() => addTo(option)}
              />
            );
          })}
        </ul>
      </Sheet>
      {plan ? (
        <ExpenseSheet
          key={plan.id}
          open={adding}
          onOpenChange={setAdding}
          plan={plan}
          onSaved={() => router.push(planPath(plan.id))}
        />
      ) : null}
    </>
  );
}
