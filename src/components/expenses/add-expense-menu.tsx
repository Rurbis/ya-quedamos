"use client";

import { Layers, Receipt, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ScanSheet, type ExpenseStart } from "@/components/receipts/scan-sheet";
import { AddMenu } from "@/components/shell/add-menu";
import { MenuItem } from "@/components/ui/menu";
import { Sheet } from "@/components/ui/dialog";
import { ListRow } from "@/components/ui/list";
import { planPath } from "@/lib/plans/plan-path";
import { currentMembers, type Plan } from "@/lib/plans/plans";
import { ExpenseSheet } from "./expense-sheet";

type Way = "by-hand" | "scan";

/** The "+" of "Tus Planes". With several Plans open, it asks first which one the expense is for. */
export function AddExpenseMenu({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const router = useRouter();
  const [choosing, setChoosing] = useState(false);
  const [way, setWay] = useState<Way>("by-hand");
  const [planId, setPlanId] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [form, setForm] = useState<{ open: boolean; number: number; start?: ExpenseStart }>({
    open: false,
    number: 0,
  });
  const plan = plans.find(({ id }) => id === planId);
  const [onlyPlan] = plans;

  function addTo({ id }: Plan, how: Way) {
    setChoosing(false);
    setPlanId(id);
    if (how === "scan") setScanning(true);
    // One that was closed halfway keeps what it had, unless it came from a ticket.
    else {
      setForm(({ number, start }) => ({ open: true, number: start ? number + 1 : number }));
    }
  }

  function begin(how: Way) {
    setWay(how);
    if (onlyPlan && plans.length === 1) addTo(onlyPlan, how);
    else setChoosing(true);
  }

  return (
    <>
      <AddMenu>
        <MenuItem icon={<Receipt />} onSelect={() => begin("by-hand")}>
          Agregar gasto
        </MenuItem>
        <MenuItem icon={<ScanLine />} onSelect={() => begin("scan")}>
          Escanear ticket
        </MenuItem>
        <MenuItem icon={<Layers />} onSelect={() => router.push("/planes/nuevo")}>
          Crear un Plan
        </MenuItem>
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
                onSelect={() => addTo(option, way)}
              />
            );
          })}
        </ul>
      </Sheet>
      {plan ? (
        <>
          <ScanSheet
            key={`scan-${plan.id}`}
            open={scanning}
            onOpenChange={setScanning}
            plan={plan}
            onDone={(start) => {
              setScanning(false);
              setForm(({ number }) => ({ open: true, number: number + 1, start }));
            }}
          />
          <ExpenseSheet
            key={`${plan.id}-${form.number}`}
            open={form.open}
            onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
            plan={plan}
            start={form.start}
            onSaved={() => router.push(planPath(plan.id))}
          />
        </>
      ) : null}
    </>
  );
}
