"use client";

import { Receipt, Settings2 } from "lucide-react";
import { TicketPanel } from "@/components/brand/ticket";
import { JoinRequests } from "@/components/invitations/join-requests";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { TopBar } from "@/components/shell/top-bar";
import { IconLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/screen-states";
import { planPath } from "@/lib/plans/plan-path";
import { countedMembers } from "@/lib/plans/plans";
import { ArchivedNotice } from "./archived-notice";
import { BalanceCard } from "./balance-card";
import { planFacts } from "./plan-balance";
import { PlanTravel } from "./plan-card";
import { PlanMembers } from "./plan-members";
import { usePlan } from "./plan-provider";

export function PlanScreen() {
  const plan = usePlan();
  const { mood, amountMinor, missingPayments, hasMovements } = planFacts(plan);
  const members = countedMembers(plan);
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));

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
        <EmptyState
          icon={<Receipt />}
          title="Aquí van los gastos"
          description="Muy pronto podrás agregarlos y dividirlos entre todos."
        />
        <div className="pt-4">
          <PlanMembers />
        </div>
      </div>
    </>
  );
}
