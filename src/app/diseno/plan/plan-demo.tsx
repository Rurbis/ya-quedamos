"use client";

import { BedDouble, Car, EllipsisVertical, Receipt, ScanLine, Utensils } from "lucide-react";
import { useState, type ReactNode } from "react";
import { AddMenu, AddMenuItem } from "@/components/shell/add-menu";
import { TopBar } from "@/components/shell/top-bar";
import { RowAmount } from "@/components/ui/amount";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { BalanceCard } from "@/components/ui/balance-card";
import { Button, IconButton } from "@/components/ui/button";
import { CategoryIcon, ListRow, ListSection } from "@/components/ui/list";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tabs } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toaster";
import type { MemberColor } from "@/lib/members/initials";
import { formatMoney } from "@/lib/money/format-money";

// Sample data only: this screen shows the app shell and the Plan's first viewport with fake numbers.
const MEMBERS = [
  { name: "Tú", colorIndex: 3 },
  { name: "Luis Pérez", colorIndex: 1 },
  { name: "Sofía Ruiz", colorIndex: 2 },
  { name: "Ana García", colorIndex: 0 },
  { name: "Diego Mora", colorIndex: 5 },
  { name: "Mariana Ochoa", colorIndex: 4 },
] as const;

const LUIS_PAYMENT = 48_000;
const SOFIA_DEBT = 77_000;

type Expense = {
  id: string;
  day: "Hoy" | "Ayer";
  title: string;
  description: string;
  icon: ReactNode;
  color: MemberColor;
  label: string;
  amountMinor: number;
  tone: "positive" | "negative" | "muted";
  fresh?: boolean;
};

const INITIAL_EXPENSES: readonly Expense[] = [
  {
    id: "tacos",
    day: "Hoy",
    title: "Tacos al pastor",
    description: "Pagó Ana · $480.00",
    icon: <Utensils />,
    color: "orange",
    label: "debes",
    amountMinor: 8_000,
    tone: "negative",
  },
  {
    id: "gasolina",
    day: "Hoy",
    title: "Gasolina",
    description: "Pagaste tú · $1,200.00",
    icon: <Car />,
    color: "blue",
    label: "prestaste",
    amountMinor: 100_000,
    tone: "positive",
  },
  {
    id: "hospedaje",
    day: "Ayer",
    title: "Hospedaje, dos noches",
    description: "Pagó Mariana · $7,800.00",
    icon: <BedDouble />,
    color: "purple",
    label: "debes",
    amountMinor: 130_000,
    tone: "negative",
  },
];

const money = (amountMinor: number) => formatMoney(amountMinor, "MXN");

function ExpenseList({ expenses }: Readonly<{ expenses: readonly Expense[] }>) {
  return (
    <div className="pt-2">
      {(["Hoy", "Ayer"] as const).map((day) => (
        <ListSection key={day} title={day}>
          {expenses
            .filter((expense) => expense.day === day)
            .map((expense) => (
              <ListRow
                key={expense.id}
                fresh={expense.fresh}
                leading={<CategoryIcon color={expense.color} icon={expense.icon} />}
                title={expense.title}
                description={expense.description}
                trailing={
                  <RowAmount
                    label={expense.label}
                    amountMinor={expense.amountMinor}
                    currency="MXN"
                    tone={expense.tone}
                  />
                }
              />
            ))}
        </ListSection>
      ))}
    </div>
  );
}

function PaymentNotice({ confirmed, onConfirm }: { confirmed: boolean; onConfirm: () => void }) {
  return (
    <div
      className={
        confirmed
          ? "flex items-center gap-3 rounded-lg border border-line bg-surface p-3"
          : "flex items-center gap-3 rounded-lg bg-brand-tint p-3"
      }
    >
      <Avatar name="Luis Pérez" colorIndex={1} size="sm" />
      <p className="min-w-0 flex-1 text-body-sm text-ink">
        {confirmed ? (
          <>
            Recibiste {money(LUIS_PAYMENT)} de Luis. <StatusBadge status="confirmed" animate />
          </>
        ) : (
          <>Luis registró que te pagó {money(LUIS_PAYMENT)}.</>
        )}
      </p>
      {confirmed ? null : (
        <Button variant="quiet" onClick={onConfirm}>
          Confirmar
        </Button>
      )}
    </div>
  );
}

export function PlanDemo() {
  const [expenses, setExpenses] = useState<readonly Expense[]>(INITIAL_EXPENSES);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [settled, setSettled] = useState(false);
  const [tab, setTab] = useState("expenses");
  const [added, setAdded] = useState(0);

  const owedToYou = settled ? 0 : SOFIA_DEBT + (paymentConfirmed ? 0 : LUIS_PAYMENT);
  const detail = paymentConfirmed
    ? `Sofía te debe ${money(SOFIA_DEBT)}`
    : `Luis te debe ${money(LUIS_PAYMENT)} · Sofía te debe ${money(SOFIA_DEBT)}`;

  function addExpense() {
    const next = added + 1;
    setAdded(next);
    setTab("expenses");
    setExpenses((current) => [
      {
        id: `cafe-${next}`,
        day: "Hoy",
        title: "Café de la mañana",
        description: "Pagaste tú · $180.00",
        icon: <Receipt />,
        color: "green",
        label: "prestaste",
        amountMinor: 15_000,
        tone: "positive",
        fresh: true,
      },
      ...current.map((expense) => ({ ...expense, fresh: false })),
    ]);
    toast("Gasto guardado", { description: "Café de la mañana · $180.00" });
  }

  function confirmPayment() {
    setPaymentConfirmed(true);
    toast("Pago confirmado", { description: `Luis · ${money(LUIS_PAYMENT)}` });
  }

  function restart() {
    setExpenses(INITIAL_EXPENSES);
    setPaymentConfirmed(false);
    setSettled(false);
    setTab("expenses");
  }

  return (
    <>
      <TopBar
        back={{ href: "/diseno", label: "Sistema de diseño" }}
        actions={<IconButton label="Opciones del Plan" icon={<EllipsisVertical aria-hidden />} />}
      />
      <AddMenu>
        <AddMenuItem icon={<Receipt />} onSelect={addExpense}>
          Agregar gasto
        </AddMenuItem>
        <AddMenuItem
          icon={<ScanLine />}
          onSelect={() => toast("Aquí se abrirá la cámara para escanear el ticket")}
        >
          Escanear ticket
        </AddMenuItem>
      </AddMenu>

      <div className="flex flex-col gap-4 px-4 pt-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-[1.75rem] leading-none"
          >
            🏖️
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 className="truncate text-title text-ink">Viaje a la playa</h1>
            <AvatarGroup members={MEMBERS} max={4} />
          </div>
        </div>

        <BalanceCard
          amountMinor={owedToYou}
          currency="MXN"
          detail={detail}
          celebrate={settled}
          actions={
            settled ? (
              <Button variant="secondary" onClick={restart}>
                Repetir la demostración
              </Button>
            ) : (
              <>
                <Button
                  onClick={() => {
                    setSettled(true);
                    toast("Pago registrado");
                  }}
                >
                  Registrar pago
                </Button>
                <Button variant="secondary" onClick={() => setTab("balances")}>
                  Ver saldos
                </Button>
              </>
            )
          }
        />

        {settled ? null : <PaymentNotice confirmed={paymentConfirmed} onConfirm={confirmPayment} />}
      </div>

      <Tabs
        label="Secciones del Plan"
        value={tab}
        onValueChange={setTab}
        className="mt-4"
        tabs={[
          { id: "expenses", label: "Gastos", content: <ExpenseList expenses={expenses} /> },
          {
            id: "balances",
            label: "Saldos",
            content: (
              <ul className="mt-2 divide-y divide-line border-y border-line bg-surface">
                {settled ? (
                  <li className="px-4 py-4 text-body text-ink-muted">Todos están a mano.</li>
                ) : (
                  <>
                    {paymentConfirmed ? null : (
                      <ListRow
                        leading={<Avatar name="Luis Pérez" colorIndex={1} />}
                        title="Luis Pérez"
                        trailing={
                          <RowAmount
                            label="te debe"
                            amountMinor={LUIS_PAYMENT}
                            currency="MXN"
                            tone="positive"
                          />
                        }
                      />
                    )}
                    <ListRow
                      leading={<Avatar name="Sofía Ruiz" colorIndex={2} />}
                      title="Sofía Ruiz"
                      trailing={
                        <RowAmount
                          label="te debe"
                          amountMinor={SOFIA_DEBT}
                          currency="MXN"
                          tone="positive"
                        />
                      }
                    />
                  </>
                )}
              </ul>
            ),
          },
          {
            id: "activity",
            label: "Actividad",
            content: (
              <p className="px-4 pt-4 text-body text-ink-muted">Lo último que pasó en el Plan.</p>
            ),
          },
          {
            id: "stats",
            label: "Estadísticas",
            content: <p className="px-4 pt-4 text-body text-ink-muted">En qué se fue el dinero.</p>,
          },
        ]}
      />
    </>
  );
}
