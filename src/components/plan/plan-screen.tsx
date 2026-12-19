"use client";

import { RotateCcwClock, Settings2, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { TicketPanel } from "@/components/brand/ticket";
import { ExpenseList } from "@/components/expenses/expense-list";
import { ExpenseSheet } from "@/components/expenses/expense-sheet";
import { InviteSheet } from "@/components/invitations/invite-sheet";
import { JoinRequests } from "@/components/invitations/join-requests";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { ActionDock } from "@/components/shell/action-dock";
import { TopBar } from "@/components/shell/top-bar";
import { Button, IconLink } from "@/components/ui/button";
import { Shortcut, ShortcutRow } from "@/components/ui/shortcut";
import { planPath } from "@/lib/plans/plan-path";
import { MAX_MEMBERS, countedMembers, currentMembers } from "@/lib/plans/plans";
import { ArchivedNotice } from "./archived-notice";
import { BalanceCard } from "./balance-card";
import { planFacts } from "./plan-balance";
import { PlanTravel } from "./plan-card";
import { usePlan } from "./plan-provider";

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
  const [form, setForm] = useState({ open: false, number: 0, saved: false });
  const add = () =>
    setForm(({ number, saved }) => ({
      open: true,
      number: saved ? number + 1 : number,
      saved: false,
    }));

  const canInvite =
    plan.me.role === "admin" && !plan.isArchived && currentMembers(plan).length < MAX_MEMBERS;

  return (
    <>
      <TopBar
        back={{ href: "/planes", label: "tus Planes" }}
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
        <ArchivedNotice />
        <JoinRequests />
        <ShortcutRow>
          {canInvite ? (
            <Shortcut icon={<UserPlus />} label="Invitar" onClick={() => setInviting(true)} />
          ) : null}
          <Shortcut
            icon={<RotateCcwClock />}
            label="Actividad"
            href={planPath(plan.id, "actividad")}
          />
        </ShortcutRow>
        <ExpenseList freshId={freshId} onAdd={add} />
      </div>

      {plan.isArchived ? null : (
        <>
          <ActionDock>
            <Button onClick={add}>Agregar gasto</Button>
          </ActionDock>
          <ExpenseSheet
            key={form.number}
            open={form.open}
            onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
            plan={plan}
            onSaved={(id) => {
              setFreshId(id);
              setForm((current) => ({ ...current, saved: true }));
            }}
          />
        </>
      )}
      <InviteSheet open={inviting} onOpenChange={setInviting} />
    </>
  );
}
