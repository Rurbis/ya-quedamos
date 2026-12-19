"use client";

import { HandCoins, RotateCw } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { ExpenseIcon } from "@/components/expenses/expense-icon";
import { PAGE_SIZE } from "@/components/expenses/expense-queries";
import { usePlan } from "@/components/plan/plan-provider";
import { RowAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { ListRow, ListSection, RowIcon } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { queryCache } from "@/lib/data/query-cache";
import { groupByDay, nameDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import { crowdOf } from "@/lib/expenses/describe-expense";
import type { Member } from "@/lib/plans/plans";
import { describeAccountLine, describeTotal } from "@/lib/settlements/describe-settlement";
import { accountQuery } from "./settlement-queries";

/** The database gives a thousand lines at most, and one of them is to know whether there are more. */
const MAX_LINES = 999;

function AccountLines({ memberId }: Readonly<{ memberId: string }>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query = accountQuery(plan.id, memberId, limit);
  const { data, error } = useQuery(query);

  if (!data) {
    if (error === undefined) return <ListSkeleton label="Cargando las cuentas" />;
    return (
      <ErrorState
        title="No pudimos cargar las cuentas"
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
  if (data.lines.length === 0) {
    return (
      <EmptyState
        icon={<HandCoins />}
        title="Sin movimientos"
        description="Todavía no hay gastos ni pagos en esta cuenta."
      />
    );
  }

  function showMore() {
    const next = Math.min(limit + PAGE_SIZE, MAX_LINES);
    if (data) queryCache.seed(accountQuery(plan.id, memberId, next), data);
    setLimit(next);
  }

  return (
    <>
      {groupByDay(data.lines, ({ day }) => day).map(({ day, items }) => (
        <ListSection key={day} title={nameDay(day)}>
          {items.map((line) => {
            const text = describeAccountLine(crowd, memberId, line, plan.currency);
            return (
              <ListRow
                key={line.id}
                wrap
                leading={
                  line.kind === "expense" ? (
                    <ExpenseIcon category={line.category} />
                  ) : (
                    <RowIcon>
                      <HandCoins />
                    </RowIcon>
                  )
                }
                title={text.title}
                description={text.detail}
                trailing={
                  text.tone === "muted" ? (
                    <span className="text-caption text-ink-muted">{text.label}</span>
                  ) : (
                    <RowAmount
                      label={text.label}
                      amountMinor={line.netMinor}
                      currency={plan.currency}
                      tone={text.tone}
                    />
                  )
                }
              />
            );
          })}
        </ListSection>
      ))}
      {data.hasMore && limit < MAX_LINES ? (
        <Button variant="secondary" block className="mt-3" onClick={showMore}>
          Ver más
        </Button>
      ) : null}
    </>
  );
}

/** Why somebody owes or is owed: each expense and each payment that counts for them. */
export function AccountSheet({
  open,
  onOpenChange,
  member,
}: Readonly<LayerState & { member: Member | undefined }>) {
  const { me, currency } = usePlan();
  const isMe = member?.id === me.id;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="wrap-anywhere">
          {isMe ? "Tus cuentas" : `Las cuentas de ${member?.name ?? ""}`}
        </span>
      }
      description={
        <>
          <b className="font-semibold text-ink tabular-nums">
            {describeTotal(isMe, member?.balanceMinor ?? 0, currency)}
          </b>
          . Es la suma de estos gastos y pagos.
        </>
      }
      readOnly
    >
      {member ? <AccountLines key={member.id} memberId={member.id} /> : null}
    </Sheet>
  );
}
