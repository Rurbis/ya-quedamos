"use client";

import { ChartPie, EllipsisVertical, RotateCcwClock, ScanLine, UserPlus } from "lucide-react";
import { useRef, useState } from "react";
import { TicketPanel } from "@/components/brand/ticket";
import { BalanceCard } from "@/components/plan/balance-card";
import { planMood } from "@/components/plan/plan-balance";
import { PlanTravel } from "@/components/plan/plan-travel";
import { ActionDock } from "@/components/shell/action-dock";
import { BellLink } from "@/components/shell/bell-link";
import { TopBar } from "@/components/shell/top-bar";
import { RowAmount } from "@/components/ui/amount";
import { Avatar } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Celebration } from "@/components/ui/celebration";
import { Sheet } from "@/components/ui/dialog";
import { CategoryIcon, ListCard, ListRow, ListSection } from "@/components/ui/list";
import { Shortcut, ShortcutRow } from "@/components/ui/shortcut";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toaster";
import { formatMoney } from "@/lib/money/format-money";
import {
  CURRENCY,
  FRIENDS,
  INITIAL_PLAN,
  LUIS_PAYMENT,
  MEMBER_COUNT,
  addExpense,
  confirmLuisPayment,
  debtors,
  memberStatuses,
  owedToYou,
  receivePayment,
  totalSpent,
  type DemoPlan,
  type FriendId,
  type NewExpense,
} from "../demo-plan";
import { useDemoPlan } from "../demo-provider";
import { CATEGORIES, NewExpenseSheet } from "../new-expense-sheet";

const money = (amountMinor: number) => formatMoney(amountMinor, CURRENCY);

/** Lets the last digits reach zero before the party covers them. */
const PARTY_DELAY_MS = 650;

function Expenses({ plan }: Readonly<{ plan: DemoPlan }>) {
  return (
    <ListCard>
      {(["Hoy", "Ayer"] as const).map((day) => (
        <ListSection key={day} title={day}>
          {plan.expenses
            .filter((expense) => expense.day === day)
            .map((expense) => {
              const { icon, color } = CATEGORIES[expense.category];
              const lent = expense.yourShareMinor > 0;
              return (
                <ListRow
                  key={expense.id}
                  fresh={expense.id === plan.freshId}
                  leading={<CategoryIcon color={color} icon={icon} />}
                  title={expense.title}
                  description={`${expense.paidBy}, ${money(expense.amountMinor)}`}
                  trailing={
                    <RowAmount
                      label={lent ? "prestaste" : "debes"}
                      amountMinor={expense.yourShareMinor}
                      currency={CURRENCY}
                      tone={lent ? "positive" : "negative"}
                    />
                  }
                />
              );
            })}
        </ListSection>
      ))}
    </ListCard>
  );
}

function Balances({ plan }: Readonly<{ plan: DemoPlan }>) {
  const owing = debtors(plan);
  return (
    <ListCard>
      <ul className="divide-y divide-line">
        {owing.map(({ id, name, colorIndex }) => (
          <ListRow
            key={id}
            leading={<Avatar name={name} colorIndex={colorIndex} />}
            title={name}
            trailing={
              <RowAmount
                label="te debe"
                amountMinor={plan.debts[id]}
                currency={CURRENCY}
                tone="positive"
              />
            }
          />
        ))}
        {owing.length === 0 ? (
          <ListRow title="Todos están a mano" description="Nadie le debe nada a nadie." />
        ) : null}
      </ul>
    </ListCard>
  );
}

function PaymentNotice({
  confirmed,
  onConfirm,
}: Readonly<{ confirmed: boolean; onConfirm: () => void }>) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="flex min-h-17 flex-wrap items-center gap-3 rounded-[1.5rem] bg-brand-tint py-3 pr-3 pl-3.5 inset-ring-[1.5px] inset-ring-brand-ink/25"
    >
      <Avatar name="Luis Pérez" colorIndex={1} />
      <p className="min-w-0 flex-1 basis-16 text-body-sm leading-snug text-ink">
        {confirmed ? "Recibiste " : "Luis dice que te pagó "}
        <b className="font-semibold whitespace-nowrap tabular-nums">{money(LUIS_PAYMENT)}</b>
        {confirmed ? " de Luis" : null}
      </p>
      {confirmed ? (
        <StatusBadge status="confirmed" animate />
      ) : (
        <Button
          size="sm"
          onClick={() => {
            // The button goes away: keep the focus where the answer shows up.
            ref.current?.focus({ preventScroll: true });
            onConfirm();
          }}
        >
          Confirmar
        </Button>
      )}
    </div>
  );
}

export function PlanScreen() {
  const [plan, setPlan] = useDemoPlan();
  const [tab, setTab] = useState("expenses");
  const [layer, setLayer] = useState<"expense" | "payment" | "party" | null>(null);

  const balance = owedToYou(plan);
  const owing = debtors(plan);
  const settled = owing.length === 0;

  const layerState = (name: NonNullable<typeof layer>) => ({
    open: layer === name,
    onOpenChange: (open: boolean) =>
      setLayer((current) => (open ? name : current === name ? null : current)),
  });

  /** Applies a payment: the party if it was the last one, a short notice otherwise. */
  function apply(next: DemoPlan, title: string, description: string) {
    setPlan(next);
    if (debtors(next).length > 0) {
      toast(title, { description });
      return;
    }
    toast.dismiss();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => setLayer("party"), still ? 0 : PARTY_DELAY_MS);
  }

  function saveExpense(expense: NewExpense) {
    setPlan((current) => addExpense(current, expense));
    setTab("expenses");
    toast("Gasto guardado", { description: `${expense.title} · ${money(expense.amountMinor)}` });
  }

  function receive(friend: FriendId, name: string) {
    setLayer(null);
    apply(
      receivePayment(plan, friend),
      "Pago registrado",
      `${name} · ${money(plan.debts[friend])}`,
    );
  }

  return (
    <>
      <TopBar
        back={{ href: "/diseno/planes", label: "tus Planes" }}
        title="Viaje a la playa"
        actions={
          <>
            <BellLink />
            <IconButton
              label="Opciones del Plan"
              icon={<EllipsisVertical aria-hidden />}
              onClick={() => toast("Aquí irán las opciones del Plan")}
            />
          </>
        }
      />
      <PlanTravel id="playa" part="ticket">
        <TicketPanel
          mood={planMood(balance, owing.length)}
          className="h-57 pb-8.5 md:rounded-b-lg"
        />
      </PlanTravel>

      <div className="relative -mt-11 grid grid-cols-[minmax(0,1fr)] gap-3.5 px-4">
        <BalanceCard
          planId="playa"
          amountMinor={balance}
          currency={CURRENCY}
          missingPayments={owing.length}
          members={memberStatuses(plan)}
        />

        {settled || plan.luisPayment === "none" ? null : (
          <PaymentNotice
            confirmed={plan.luisPayment === "confirmed"}
            onConfirm={() =>
              apply(confirmLuisPayment(plan), "Pago confirmado", `Luis · ${money(LUIS_PAYMENT)}`)
            }
          />
        )}

        <ShortcutRow>
          <Shortcut
            icon={<ScanLine />}
            label="Escanear"
            onClick={() => toast("Aquí se abrirá la cámara para leer el ticket")}
          />
          <Shortcut
            icon={<UserPlus />}
            label="Invitar"
            onClick={() => toast("Aquí se compartirá el enlace de invitación")}
          />
          <Shortcut
            icon={<ChartPie />}
            label="Gráficas"
            onClick={() => toast("Aquí verás en qué se fue el dinero")}
          />
          <Shortcut
            icon={<RotateCcwClock />}
            label="Actividad"
            onClick={() => toast("Aquí verás todo lo que pasó en el Plan")}
          />
        </ShortcutRow>

        <Tabs
          label="Secciones del Plan"
          value={tab}
          onValueChange={setTab}
          tabs={[
            { id: "expenses", label: "Gastos", content: <Expenses plan={plan} /> },
            { id: "balances", label: "Saldos", content: <Balances plan={plan} /> },
          ]}
        />
      </div>

      <ActionDock>
        <Button onClick={() => setLayer("expense")}>Agregar gasto</Button>
        {/* The same button in both states, so it keeps the focus when the last payment arrives. */}
        <Button
          variant="secondary"
          onClick={settled ? () => setPlan(INITIAL_PLAN) : () => setLayer("payment")}
        >
          {settled ? "Empezar de nuevo" : "Registrar pago"}
        </Button>
      </ActionDock>

      <NewExpenseSheet {...layerState("expense")} onSave={saveExpense} />
      <Sheet {...layerState("payment")} title="¿Quién te pagó?">
        <ul className="divide-y divide-line">
          {FRIENDS.filter(({ id }) => plan.debts[id] > 0).map(({ id, name, colorIndex }) => (
            <ListRow
              key={id}
              leading={<Avatar name={name} colorIndex={colorIndex} />}
              title={name}
              trailing={
                <RowAmount
                  label="te debe"
                  amountMinor={plan.debts[id]}
                  currency={CURRENCY}
                  tone="positive"
                />
              }
              onSelect={() => receive(id, name)}
            />
          ))}
        </ul>
      </Sheet>
      <Celebration
        {...layerState("party")}
        description={`${plan.expenses.length} gastos, ${money(totalSpent(plan))} entre ${MEMBER_COUNT} amigos. Nadie le debe nada a nadie.`}
      />
    </>
  );
}
