import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { TicketPanel, type TicketMood } from "@/components/brand/ticket";
import { Amount, RollingAmount } from "@/components/ui/amount";
import { Pill } from "@/components/ui/pill";
import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "@/components/ui/status-badge";
import { cx } from "@/lib/cx";
import { describeBalance, describeMissing, describeSettled } from "./plan-balance";

/** The navigation from a card to its Plan: only then do the parts travel. */
export const TRAVEL = "plan-travel";

/**
 * The parts of a Plan that travel between its card and its screen. Both sides use the same names, and
 * they only travel when the card was tapped: reaching the Plan from anywhere else, such as a notice, it
 * simply appears (Safari breaks when the card it would travel from is no longer on the screen).
 * Source: node_modules/next/dist/docs/app/guides/view-transitions.md → Step 1 and "transitionTypes"
 */
export function PlanTravel({
  id,
  part,
  children,
}: Readonly<{ id: string; part: "ticket" | "balance"; children: ReactNode }>) {
  return (
    <ViewTransition
      name={`plan-${part}-${id}`}
      share={{ [TRAVEL]: "yq-travel", default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

type PlanSummary = {
  id: string;
  name: string;
  emoji: string;
  mood: TicketMood;
  /** Positive: others owe you. Negative: you owe. Zero: everyone is even. */
  amountMinor: number;
  currency: string;
  settledCount: number;
  memberCount: number;
  /** False for a Plan that has no expenses yet. */
  hasMovements?: boolean;
  /** Payments that wait for an answer of whoever looks at the card. */
  toConfirm?: number;
};

type PlanCardProps = PlanSummary & {
  /** Half-width version: the ticket, the name and one line. */
  compact?: boolean;
} & ({ href: string; onSelect?: never } | { href?: never; onSelect: () => void });

/** A Plan in the list. The whole card opens it. */
export function PlanCard({ href, onSelect, compact = false, ...plan }: PlanCardProps) {
  const className =
    "yq-press block w-full overflow-hidden rounded-lg bg-surface p-1.5 text-center text-ink";
  const content = compact ? <CompactContent {...plan} /> : <FullContent {...plan} />;

  return href === undefined ? (
    <button type="button" onClick={onSelect} className={className}>
      {content}
    </button>
  ) : (
    <Link href={href} transitionTypes={[TRAVEL]} className={className}>
      {content}
    </Link>
  );
}

// Inside a link or a button, so everything below is a <span>.
function Panel({ id, mood, className }: Pick<PlanSummary, "id" | "mood"> & { className: string }) {
  return (
    <PlanTravel id={id} part="ticket">
      <TicketPanel mood={mood} className={cx("rounded-[1.4375rem]", className)} />
    </PlanTravel>
  );
}

function FullContent({
  id,
  name,
  emoji,
  mood,
  amountMinor,
  currency,
  settledCount,
  memberCount,
  hasMovements = true,
  toConfirm = 0,
}: PlanSummary) {
  const { label, tone } = describeBalance(amountMinor);
  return (
    <>
      <Panel id={id} mood={mood} className="h-41" />
      <span className="@container flex flex-col items-center px-3 pt-3.5 pb-3">
        <span className="text-body-sm text-ink-muted">{label}</span>
        <PlanTravel id={id} part="balance">
          <span className="inline-flex">
            <RollingAmount amountMinor={amountMinor} currency={currency} tone={tone} size="md" />
          </span>
        </PlanTravel>
        {hasMovements ? (
          <span className="mt-2.5 mb-2 w-full">
            <Progress value={settledCount} total={memberCount} />
          </span>
        ) : null}
        <span className="text-body-sm text-ink-muted">
          {describeSettled(settledCount, memberCount, hasMovements)}
        </span>
        {toConfirm > 0 ? (
          <span className="mt-2">
            <StatusBadge status="awaiting">
              {toConfirm === 1 ? "1 pago por confirmar" : `${toConfirm} pagos por confirmar`}
            </StatusBadge>
          </span>
        ) : null}
        <Pill icon={emoji} className="mt-3">
          {name}
        </Pill>
      </span>
    </>
  );
}

function CompactContent({
  id,
  name,
  mood,
  amountMinor,
  currency,
  hasMovements,
  toConfirm = 0,
}: PlanSummary) {
  return (
    <>
      <Panel id={id} mood={mood} className="h-26" />
      <span className="flex flex-col items-center gap-0.5 px-1 pt-3 pb-2.5">
        <span className="line-clamp-2 text-body leading-tight font-semibold max-xs:line-clamp-none">
          {name}
        </span>
        <CompactStatus
          mood={mood}
          amountMinor={amountMinor}
          currency={currency}
          hasMovements={hasMovements}
        />
        {toConfirm > 0 ? (
          <span className="mt-1">
            <StatusBadge status="awaiting">{`${toConfirm} por confirmar`}</StatusBadge>
          </span>
        ) : null}
      </span>
    </>
  );
}

function CompactStatus({
  mood,
  amountMinor,
  currency,
  hasMovements = true,
}: Pick<PlanSummary, "mood" | "amountMinor" | "currency" | "hasMovements">) {
  if (!hasMovements) {
    return <span className="text-label text-ink-muted">{describeMissing(0, false)}</span>;
  }
  if (mood === "settled") {
    return <span className="text-label text-positive">¡Ya quedaron!</span>;
  }
  if (amountMinor === 0) return <span className="text-label text-ink-muted">Estás a mano</span>;
  const owes = amountMinor < 0;
  return (
    <span className={cx("text-label", owes ? "text-negative" : "text-positive")}>
      {owes ? "Debes " : "Te deben "}
      <Amount amountMinor={amountMinor} currency={currency} tone="inherit" />
    </span>
  );
}
