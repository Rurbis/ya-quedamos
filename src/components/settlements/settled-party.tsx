"use client";

import { useEffect, useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { Celebration } from "@/components/ui/celebration";
import { toast } from "@/components/ui/toaster";
import { countMissingPayments } from "@/lib/plans/plans";

/** Lets the last digits reach zero before the party covers them. */
const PARTY_DELAY_MS = 650;

/** "¡Ya quedaron!", when the last missing payment arrives while the person has the Plan open. */
export function SettledParty() {
  const plan = usePlan();
  // Without expenses nobody owes anything either, but there is nothing to celebrate.
  const isSettled = plan.hasMovements && countMissingPayments(plan) === 0;
  const [wasSettled, setWasSettled] = useState(isSettled);
  const [party, setParty] = useState<"none" | "coming" | "on">("none");

  if (isSettled !== wasSettled) {
    setWasSettled(isSettled);
    setParty(isSettled && !plan.isReadOnly ? "coming" : "none");
  }

  useEffect(() => {
    if (party !== "coming") return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => {
        toast.dismiss();
        setParty("on");
      },
      still ? 0 : PARTY_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [party]);

  return (
    <Celebration
      open={party === "on"}
      onOpenChange={(open) => setParty(open ? "on" : "none")}
      description={`${plan.name} quedó en ceros. Nadie le debe nada a nadie.`}
      note={
        <>
          ¿Falta algo? El Plan está en <b className="font-semibold">Ya quedaron</b>, dentro de
          Planes. Ahí pueden agregar o cambiar gastos.
        </>
      }
    />
  );
}
