"use client";

import { HandCoins, Receipt, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { planMood } from "@/components/plan/plan-balance";
import { PlanCard } from "@/components/plan/plan-card";
import { SummaryCard } from "@/components/plan/summary-card";
import { AddMenu } from "@/components/shell/add-menu";
import { MenuItem } from "@/components/ui/menu";
import { TopBar } from "@/components/shell/top-bar";
import { Avatar } from "@/components/ui/avatar";
import { Pill } from "@/components/ui/pill";
import { toast } from "@/components/ui/toaster";
import { formatMoney } from "@/lib/money/format-money";
import {
  CURRENCY,
  MEMBER_COUNT,
  YOU,
  addExpense,
  debtors,
  memberStatuses,
  owedToYou,
  type NewExpense,
} from "../demo-plan";
import { useDemoPlan } from "../demo-provider";
import { NewExpenseSheet } from "../new-expense-sheet";

const DEPA_DEBT = 64_000;

const onlyTheBeach = () => toast("En este ejemplo solo se abre Viaje a la playa");

export function PlansScreen() {
  const [plan, setPlan] = useDemoPlan();
  const [adding, setAdding] = useState(false);
  const router = useRouter();

  const balance = owedToYou(plan);
  const missing = debtors(plan).length;

  function save(expense: NewExpense) {
    setPlan((current) => addExpense(current, expense));
    toast("Gasto guardado", {
      description: `${expense.title} · ${formatMoney(expense.amountMinor, CURRENCY)}`,
    });
    router.push("/diseno/plan");
  }

  return (
    <>
      <TopBar actions={<Avatar {...YOU} />} />
      <div className="px-4">
        <SummaryCard
          amountMinor={balance}
          currency={CURRENCY}
          note={
            <Pill tone="onBrand" icon={<HandCoins />}>
              Debes {formatMoney(DEPA_DEBT, CURRENCY)} en Depa
            </Pill>
          }
        />
        <h1 className="pt-6.5 pb-3.5 text-display text-ink">Tus Planes</h1>
        <ul className="grid gap-3 xs:grid-cols-2">
          <li className="xs:col-span-2">
            <PlanCard
              id="playa"
              href="/diseno/plan"
              name="Viaje a la playa"
              emoji="🏖️"
              mood={planMood(balance, missing)}
              amountMinor={balance}
              currency={CURRENCY}
              settledCount={memberStatuses(plan).filter(({ settled }) => settled).length}
              memberCount={MEMBER_COUNT}
            />
          </li>
          <li>
            <PlanCard
              compact
              id="depa"
              onSelect={onlyTheBeach}
              name="Depa"
              emoji="🏠"
              mood="owes"
              amountMinor={-DEPA_DEBT}
              currency={CURRENCY}
              settledCount={1}
              memberCount={3}
            />
          </li>
          <li>
            <PlanCard
              compact
              id="cena"
              onSelect={onlyTheBeach}
              name="Cena de Dani"
              emoji="🍝"
              mood="settled"
              amountMinor={0}
              currency={CURRENCY}
              settledCount={5}
              memberCount={5}
            />
          </li>
        </ul>
      </div>

      <AddMenu>
        <MenuItem icon={<Receipt />} onSelect={() => setAdding(true)}>
          Agregar gasto
        </MenuItem>
        <MenuItem
          icon={<ScanLine />}
          onSelect={() => toast("Aquí se abrirá la cámara para leer el ticket")}
        >
          Escanear ticket
        </MenuItem>
      </AddMenu>
      <NewExpenseSheet open={adding} onOpenChange={setAdding} onSave={save} />
    </>
  );
}
