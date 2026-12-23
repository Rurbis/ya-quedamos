"use client";

import { ChartColumn, RotateCcwClock, ScanLine, Settings2, UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TicketPanel } from "@/components/brand/ticket";
import { ExpenseList } from "@/components/expenses/expense-list";
import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { InviteSheet } from "@/components/invitations/invite-sheet";
import { JoinRequests } from "@/components/invitations/join-requests";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { ScanSheet, type ExpenseStart } from "@/components/receipts/scan-sheet";
import { BalancesTab } from "@/components/settlements/balances-tab";
import { SettledParty } from "@/components/settlements/settled-party";
import { SettlementNotices } from "@/components/settlements/settlement-notices";
import { SettlementSheet } from "@/components/settlements/settlement-sheet";
import { ActionDock } from "@/components/shell/action-dock";
import { TopBar } from "@/components/shell/top-bar";
import { Button, IconLink } from "@/components/ui/button";
import { Shortcut, ShortcutRow } from "@/components/ui/shortcut";
import { Tabs } from "@/components/ui/tabs";
import { planPath } from "@/lib/plans/plan-path";
import { sectionOf, sectionPath } from "@/lib/plans/plan-section";
import { MAX_MEMBERS, countedMembers, currentMembers } from "@/lib/plans/plans";
import { newSettlementDraft, type SettlementDraft } from "@/lib/settlements/settle-plan";
import { BalanceCard } from "./balance-card";
import { planFacts } from "./plan-balance";
import { PlanTravel } from "./plan-card";
import { usePlan } from "./plan-provider";
import { ReadOnlyNotice } from "./read-only-notice";

type Tab = "expenses" | "balances";

/** The open tab stays in the address, so reloading or coming back to it shows the same one. */
function useTab() {
  const wanted = useSearchParams().get("ver") === "saldos" ? "balances" : "expenses";
  const [tab, setTab] = useState<Tab>(wanted);
  function showTab(next: Tab) {
    setTab(next);
    const query = next === "balances" ? "?ver=saldos" : "";
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }
  return [tab, showTab] as const;
}

/** A row is new only for a moment: coming back later must not drop it in again. */
const FRESH_MS = 4000;

export function PlanScreen() {
  const plan = usePlan();
  const { mood, amountMinor, missingPayments, hasMovements } = planFacts(plan);
  const members = countedMembers(plan);
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));
  const [inviting, setInviting] = useState(false);
  const [freshId, setFreshId] = useState<string | null>(null);

  useEffect(() => {
    if (freshId === null) return;
    const timer = window.setTimeout(() => setFreshId(null), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [freshId]);

  // One that was closed halfway keeps what it had. After saving, the next one starts over.
  const [form, setForm] = useState<{
    open: boolean;
    number: number;
    saved: boolean;
    start?: ExpenseStart;
  }>({ open: false, number: 0, saved: false });
  const add = () =>
    setForm(({ number, saved, start }) => ({
      open: true,
      number: saved ? number + 1 : number,
      saved: false,
      start: saved ? undefined : start,
    }));
  const [scanning, setScanning] = useState(false);

  const [tab, showTab] = useTab();
  const accounts = useRef<HTMLDivElement>(null);

  // Each payment starts from what is missing right now.
  const [payment, setPayment] = useState<{
    open: boolean;
    number: number;
    draft?: SettlementDraft;
  }>({ open: false, number: 0 });
  const pay = (draft: SettlementDraft) =>
    setPayment(({ number }) => ({ open: true, number: number + 1, draft }));
  const nextPayment = newSettlementDraft(plan);

  const canInvite =
    plan.me.role === "admin" && !plan.isReadOnly && currentMembers(plan).length < MAX_MEMBERS;

  return (
    <>
      <TopBar
        // To the section where the Plan is now: the last payment may have moved it.
        back={{ href: sectionPath(sectionOf(plan)), label: "tus Planes" }}
        title={plan.name}
        actions={
          <IconLink
            href={planPath(plan.id, "ajustes")}
            label="Ajustes del Plan"
            icon={<Settings2 aria-hidden />}
          />
        }
      />
      <PlanTravel id={plan.id} part="ticket">
        <TicketPanel mood={mood} className="h-57 pb-8.5 md:rounded-b-lg" />
      </PlanTravel>

      <div className="relative -mt-11 grid grid-cols-[minmax(0,1fr)] gap-3.5 px-4">
        <BalanceCard
          planId={plan.id}
          amountMinor={amountMinor}
          currency={plan.currency}
          missingPayments={missingPayments}
          hasMovements={hasMovements}
          members={members.map(({ name, position, userId, status, photoPath, balanceMinor }) => ({
            name,
            colorIndex: position,
            pending: userId === null && status === "active",
            photoUrl: photoPath ? photos[photoPath] : undefined,
            settled: hasMovements ? balanceMinor === 0 : undefined,
          }))}
        />
        <ReadOnlyNotice />
        <JoinRequests />
        <ShortcutRow>
          {plan.isReadOnly ? null : (
            <Shortcut icon={<ScanLine />} label="Escanear" onClick={() => setScanning(true)} />
          )}
          {canInvite ? (
            <Shortcut icon={<UserPlus />} label="Invitar" onClick={() => setInviting(true)} />
          ) : null}
          <Shortcut icon={<ChartColumn />} label="Gráficas" href={planPath(plan.id, "graficas")} />
          <Shortcut
            icon={<RotateCcwClock />}
            label="Actividad"
            href={planPath(plan.id, "actividad")}
          />
        </ShortcutRow>
        <div
          ref={accounts}
          role="group"
          aria-label="Las cuentas del Plan"
          tabIndex={-1}
          className="flex flex-col gap-3.5 rounded-lg"
        >
          {/* The buttons of an answered payment go away: the focus stays next to what changed. */}
          <SettlementNotices onAnswered={() => accounts.current?.focus({ preventScroll: true })} />
          <Tabs
            label="Secciones del Plan"
            value={tab}
            onValueChange={(id) => showTab(id === "balances" ? "balances" : "expenses")}
            tabs={[
              {
                id: "expenses",
                label: "Gastos",
                content: <ExpenseList freshId={freshId} onAdd={add} />,
              },
              {
                id: "balances",
                label: "Saldos",
                // It asks for the payments, so it waits until somebody wants to see them.
                content:
                  tab === "balances" ? (
                    <BalancesTab
                      onPay={({ from, to }) => pay({ fromId: from, toId: to, amount: null })}
                    />
                  ) : null,
              },
            ]}
          />
        </div>
      </div>

      {plan.isReadOnly ? null : (
        <>
          <ActionDock>
            <Button onClick={add}>Agregar gasto</Button>
            {nextPayment ? (
              <Button variant="secondary" onClick={() => pay(nextPayment)}>
                Registrar pago
              </Button>
            ) : null}
          </ActionDock>
          <ScanSheet
            open={scanning}
            onOpenChange={setScanning}
            plan={plan}
            onDone={(start) => {
              setScanning(false);
              setForm(({ number }) => ({ open: true, number: number + 1, saved: false, start }));
            }}
          />
          <ExpenseSheet
            key={form.number}
            open={form.open}
            onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
            plan={plan}
            start={form.start}
            onSaved={(id) => {
              setFreshId(id);
              showTab("expenses");
              setForm((current) => ({ ...current, saved: true }));
            }}
          />
          {payment.draft ? (
            <SettlementSheet
              key={payment.number}
              open={payment.open}
              onOpenChange={(open) => setPayment((current) => ({ ...current, open }))}
              plan={plan}
              initial={payment.draft}
              onSaved={() => showTab("balances")}
            />
          ) : null}
        </>
      )}
      <InviteSheet open={inviting} onOpenChange={setInviting} />
      <SettledParty />
    </>
  );
}
