import { useId } from "react";
import { RollingAmount } from "@/components/ui/amount";
import { MemberStatusList, type MemberStatus } from "@/components/ui/member-status-list";
import { Pill } from "@/components/ui/pill";
import { describeBalance, describeMissing, describeSettled } from "./plan-balance";
import { PlanTravel } from "./plan-travel";

type BalanceCardProps = {
  planId: string;
  /** Positive: others owe you. Negative: you owe. Zero: everyone is even. */
  amountMinor: number;
  currency: string;
  missingPayments: number;
  members: readonly MemberStatus[];
  /** False for a Plan that has no expenses yet. */
  hasMovements?: boolean;
};

/**
 * The protagonist of a Plan (DESIGN.md → Components): the balance, what is missing and who is already
 * even. The words and the amount are a polite live region, so a new balance is read when it changes.
 */
export function BalanceCard({
  planId,
  amountMinor,
  currency,
  missingPayments,
  members,
  hasMovements = true,
}: BalanceCardProps) {
  const labelId = useId();
  const { label, tone } = describeBalance(amountMinor);
  const settledCount = members.filter((member) => member.settled).length;

  return (
    <section
      aria-labelledby={labelId}
      className="yq-over-ticket-balance flex flex-col items-center rounded-lg bg-surface px-4 py-4.5 text-center"
    >
      <div aria-live="polite" className="@container flex w-full flex-col items-center">
        <h2 id={labelId} className="text-body-sm text-ink-muted">
          {label}
        </h2>
        <PlanTravel id={planId} part="balance">
          <span className="inline-flex">
            <RollingAmount amountMinor={amountMinor} currency={currency} tone={tone} />
          </span>
        </PlanTravel>
        <Pill tone="brand" className="mt-2 mb-4">
          {describeMissing(missingPayments, hasMovements)}
        </Pill>
      </div>
      <MemberStatusList members={members} />
      <p className="mt-3 text-body-sm text-ink-muted">
        {describeSettled(settledCount, members.length, hasMovements)}
      </p>
    </section>
  );
}
