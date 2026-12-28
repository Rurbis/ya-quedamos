"use client";

import { ChartColumn, RotateCcwClock, ScanLine, Settings2, UserPlus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TicketPanel } from "@/components/brand/ticket";
import { ExpenseList } from "@/components/expenses/expense-list";
import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { InviteSheet } from "@/components/invitations/invite-sheet";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { ScanSheet } from "@/components/receipts/scan-sheet";
import { BalancesTab } from "@/components/settlements/balances-tab";
import { SettledParty } from "@/components/settlements/settled-party";
import { SettlementSheet } from "@/components/settlements/settlement-sheet";
import { ActionDock } from "@/components/shell/action-dock";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { Button, IconLink } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import { Shortcut, ShortcutRow } from "@/components/ui/shortcut";
import { Tabs } from "@/components/ui/tabs";
import { cx } from "@/lib/cx";
import { canInvite, closeHint, isHintClosed, nextHint, type PlanHint } from "@/lib/plans/plan-hint";
import { planPath } from "@/lib/plans/plan-path";
import { sectionOf, sectionPath } from "@/lib/plans/plan-section";
import { countedMembers, type Plan } from "@/lib/plans/plans";
import type { ExpenseStart } from "@/lib/receipts/kept-form";
import { newSettlementDraft, type SettlementDraft } from "@/lib/settlements/settle-plan";
import { BalanceCard } from "./balance-card";
import { MemberSheet } from "./member-sheets";
import { PlanAttention } from "./plan-attention";
import { planFacts } from "./plan-balance";
import { PlanTravel } from "./plan-travel";
import { usePlan } from "./plan-provider";
import { ReadOnlyNotice } from "./read-only-notice";

const HINTS: readonly PlanHint[] = ["invite", "expense"];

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

/** What to do next in a Plan that is just starting, unless they already did it or closed it. */
function useHint(plan: Plan) {
  const next = nextHint(plan);
  const [closed, setClosed] = useState<readonly PlanHint[]>(() =>
    HINTS.filter((hint) => isHintClosed(plan.id, hint)),
  );
  function close(hint: PlanHint) {
    if (next !== hint || closed.includes(hint)) return;
    closeHint(plan.id, hint);
    setClosed([...closed, hint]);
  }
  return [next !== null && closed.includes(next) ? null : next, close] as const;
}

/** A row is new only for a moment: coming back later must not drop it in again. */
const FRESH_MS = 4000;

export function PlanScreen() {
  const plan = usePlan();
  const { mood, amountMinor, missingPayments, hasMovements } = planFacts(plan);
  const members = countedMembers(plan);
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));
  const [inviting, setInviting] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);

  useEffect(() => {
    if (freshId === null) return;
    const timer = window.setTimeout(() => setFreshId(null), FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [freshId]);

  // One that was closed halfway keeps what it had. After saving it, or once it is a draft in "Escanear",
  // the next one starts over.
  const [form, setForm] = useState<{
    open: boolean;
    number: number;
    done: boolean;
    start?: ExpenseStart;
  }>({ open: false, number: 0, done: false });
  const [hint, dismissHint] = useHint(plan);
  function add() {
    dismissHint("expense");
    setForm(({ number, done, start }) => ({
      open: true,
      number: done ? number + 1 : number,
      done: false,
      start: done ? undefined : start,
    }));
  }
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

  return (
    <>
      <AppTopBar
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
        <TicketPanel
          mood={mood}
          className={cx(
            "pb-8.5 md:rounded-b-lg",
            // On a short screen it makes room, so that "Invitar" shows over the dock with its hint.
            // It stays like that once the hint is closed: nothing jumps.
            nextHint(plan) === "invite" ? "h-[clamp(7.5rem,100svh-32rem,14.25rem)]" : "h-57",
          )}
        />
      </PlanTravel>

      <div className="relative -mt-11 grid grid-cols-[minmax(0,1fr)] gap-3.5 px-4">
        {/* The buttons of an answered payment go away: the focus goes to what changed. */}
        <PlanAttention onAnswered={() => accounts.current?.focus({ preventScroll: true })} />
        <BalanceCard
          planId={plan.id}
          amountMinor={amountMinor}
          currency={plan.currency}
          missingPayments={missingPayments}
          hasMovements={hasMovements}
          members={members.map(
            ({ id, name, position, userId, status, photoPath, balanceMinor }) => ({
              name,
              colorIndex: position,
              pending: userId === null && status === "active",
              photoUrl: photoPath ? photos[photoPath] : undefined,
              settled: hasMovements ? balanceMinor === 0 : undefined,
              // One already knows who one is.
              onSelect: id === plan.me.id ? undefined : () => setChosenId(id),
            }),
          )}
        />
        <ReadOnlyNotice />
        {hint === "invite" ? (
          // Over the second of four, or of two when the letters are very large.
          <Hint at={3 / 8} atNarrow={3 / 4} onClose={() => dismissHint("invite")}>
            Invita aquí a los demás
          </Hint>
        ) : null}
        <ShortcutRow>
          {plan.isReadOnly ? null : (
            <Shortcut icon={<ScanLine />} label="Escanear" onClick={() => setScanning(true)} />
          )}
          {canInvite(plan) ? (
            <Shortcut
              icon={<UserPlus />}
              label="Invitar"
              highlighted={hint === "invite"}
              onClick={() => {
                dismissHint("invite");
                setInviting(true);
              }}
            />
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
          <ActionDock
            hint={
              hint === "expense" ? (
                <Hint
                  at={nextPayment ? 1 / 4 : 1 / 2}
                  atNarrow={1 / 2}
                  onClose={() => dismissHint("expense")}
                >
                  Anota aquí el primer gasto
                </Hint>
              ) : null
            }
          >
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
              setForm(({ number }) => ({ open: true, number: number + 1, done: false, start }));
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
              setForm((current) => ({ ...current, done: true }));
            }}
            onKept={() => setForm((current) => ({ ...current, done: true }))}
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
      <MemberSheet
        member={members.find(({ id }) => id === chosenId)}
        onClose={() => setChosenId(null)}
      />
      <SettledParty />
    </>
  );
}
