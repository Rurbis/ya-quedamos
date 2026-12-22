"use client";

import { Archive, HandCoins, RotateCw } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { PAGE_SIZE } from "@/components/expenses/expense-queries";
import { ArchivePlanDialog } from "@/components/plan/archive-plan-dialog";
import { MemberAvatar } from "@/components/plan/plan-members";
import { usePlan } from "@/components/plan/plan-provider";
import { DebtReminder } from "@/components/notifications/debt-reminder";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Amount, RowAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow, ListSection } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { queryCache } from "@/lib/data/query-cache";
import { nameDay, toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import type { Transfer } from "@/lib/money/settle-up";
import { countedMembers } from "@/lib/plans/plans";
import {
  describeMissingPayment,
  describePayment,
  describeStanding,
  describeStatus,
} from "@/lib/settlements/describe-settlement";
import { canRecord, missingTransfers } from "@/lib/settlements/settle-plan";
import type { Settlement } from "@/lib/settlements/settlements";
import { AccountSheet } from "./account-sheet";
import { SettlementDetailsSheet } from "./settlement-details-sheet";
import { settlementsQuery } from "./settlement-queries";

/** Nothing is left to pay, and an admin can put the Plan away. */
function EverybodyEven() {
  const plan = usePlan();
  const [archiving, setArchiving] = useState(false);
  const canArchive = plan.me.role === "admin" && !plan.isArchived;
  return (
    <ListCard>
      <div className="flex flex-col items-start gap-3 py-3">
        <div>
          <p className="text-body font-semibold text-ink">Todos están a mano</p>
          <p className="text-body-sm text-ink-muted">
            Nadie le debe nada a nadie.
            {canArchive ? " Si ya terminaron, archiva el Plan para guardarlo." : null}
          </p>
        </div>
        {canArchive ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<Archive aria-hidden />}
            onClick={() => setArchiving(true)}
          >
            Archivar el Plan
          </Button>
        ) : null}
      </div>
      <ArchivePlanDialog open={archiving} onOpenChange={setArchiving} />
    </ListCard>
  );
}

/** The payments that leave everybody even. */
function MissingPayments({ onPay }: Readonly<{ onPay: (transfer: Transfer) => void }>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const photos = usePhotoUrls(plan.members.map(({ photoPath }) => photoPath));
  return (
    <ListCard>
      <ListSection title="Para quedar a mano">
        {missingTransfers(plan).map((transfer) => {
          const { from, to, amountMinor } = transfer;
          const iPay = from === plan.me.id;
          const shown = plan.members.find(({ id }) => id === (iPay ? to : from));
          const waits = plan.pendingSettlements.some(
            ({ fromId, toId }) => fromId === from && toId === to,
          );
          const records = canRecord(plan, transfer);
          // Owed to me and not paid yet: I can remind them.
          const reminds = to === plan.me.id && !waits && !plan.isArchived && shown !== undefined;
          return (
            <ListRow
              key={`${from}-${to}`}
              wrap
              leading={shown ? <MemberAvatar member={shown} photos={photos} /> : null}
              title={describeMissingPayment(crowd, { fromId: from, toId: to })}
              description={
                waits ? "Hay un pago por confirmar" : records ? "Toca para registrarlo" : undefined
              }
              trailing={
                <Amount
                  amountMinor={amountMinor}
                  currency={plan.currency}
                  tone={iPay ? "negative" : to === plan.me.id ? "positive" : "default"}
                />
              }
              onSelect={records ? () => onPay(transfer) : undefined}
              footer={
                reminds ? <DebtReminder debtor={shown} amountMinor={amountMinor} /> : undefined
              }
            />
          );
        })}
      </ListSection>
    </ListCard>
  );
}

/** How each member stands, and the way to see why. */
function Standings() {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const members = countedMembers(plan);
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [showing, setShowing] = useState(false);
  return (
    <>
      <ListCard>
        <ListSection title="Cómo va cada quien">
          {members.map((member) => {
            const { label, tone } = describeStanding(member.id === plan.me.id, member.balanceMinor);
            return (
              <ListRow
                key={member.id}
                leading={<MemberAvatar member={member} photos={photos} />}
                title={nameOf(crowd, member.id)}
                description="Ver de dónde sale"
                trailing={
                  tone === "muted" ? (
                    <span className="text-caption text-ink-muted">{label}</span>
                  ) : (
                    <RowAmount
                      label={label}
                      amountMinor={member.balanceMinor}
                      currency={plan.currency}
                      tone={tone}
                    />
                  )
                }
                onSelect={() => {
                  setChosenId(member.id);
                  setShowing(true);
                }}
              />
            );
          })}
        </ListSection>
      </ListCard>
      <AccountSheet
        open={showing}
        onOpenChange={setShowing}
        member={plan.members.find(({ id }) => id === chosenId)}
      />
    </>
  );
}

/** The payments that were written down: first those that wait, then the latest ones. */
function Payments() {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const photos = usePhotoUrls(plan.members.map(({ photoPath }) => photoPath));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query = settlementsQuery(plan.id, limit);
  const { data, error } = useQuery(query);
  // The payment itself and not its id: the sheet leaves with it even when it is gone from the list.
  const [chosen, setChosen] = useState<Settlement>();
  const [showing, setShowing] = useState(false);

  if (!data) {
    if (error === undefined) return <ListSkeleton label="Cargando los pagos" />;
    return (
      <ErrorState
        title="No pudimos cargar los pagos"
        description={describeError(error)}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => void queryCache.load(query)}
          >
            Reintentar
          </Button>
        }
      />
    );
  }

  const settlements = [...plan.pendingSettlements, ...data.settlements];

  function showMore() {
    const next = limit + PAGE_SIZE;
    if (data) queryCache.seed(settlementsQuery(plan.id, next), data);
    setLimit(next);
  }

  return (
    <>
      {settlements.length > 0 ? (
        <ListCard>
          <ListSection title="Pagos">
            {settlements.map((settlement) => {
              const payer = plan.members.find(({ id }) => id === settlement.fromId);
              const counts = settlement.status === "confirmed";
              return (
                <ListRow
                  key={settlement.id}
                  leading={payer ? <MemberAvatar member={payer} photos={photos} /> : null}
                  title={describePayment(crowd, settlement)}
                  description={
                    counts
                      ? nameDay(toDay(new Date(settlement.createdAt)))
                      : describeStatus(plan, crowd, settlement)
                  }
                  trailing={
                    <Amount
                      amountMinor={settlement.amountMinor}
                      currency={plan.currency}
                      tone={counts ? "default" : "muted"}
                    />
                  }
                  onSelect={() => {
                    setChosen(settlement);
                    setShowing(true);
                  }}
                />
              );
            })}
          </ListSection>
        </ListCard>
      ) : null}
      {data.hasMore ? (
        <Button variant="secondary" block onClick={showMore}>
          Ver más pagos
        </Button>
      ) : null}
      <SettlementDetailsSheet open={showing} onOpenChange={setShowing} settlement={chosen} />
    </>
  );
}

/** Who pays whom, how everybody stands and the payments there were. */
export function BalancesTab({ onPay }: Readonly<{ onPay: (transfer: Transfer) => void }>) {
  const plan = usePlan();
  if (!plan.hasMovements) {
    return (
      <EmptyState
        icon={<HandCoins />}
        title="Aquí verás quién le paga a quién"
        description={
          plan.isArchived
            ? "Este Plan se archivó sin gastos."
            : "Con el primer gasto hacemos las cuentas, con los menos pagos posibles."
        }
      />
    );
  }
  const isEven = plan.members.every(({ balanceMinor }) => balanceMinor === 0);
  return (
    <div className="flex flex-col gap-3.5">
      {isEven ? <EverybodyEven /> : <MissingPayments onPay={onPay} />}
      <Standings />
      <Payments />
    </div>
  );
}
