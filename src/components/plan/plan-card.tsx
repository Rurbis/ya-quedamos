import Link from "next/link";
import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import { TicketPanel, type TicketMood } from "@/components/brand/ticket";
import { RollingAmount } from "@/components/ui/amount";
import { OneLine } from "@/components/ui/one-line";
import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "@/components/ui/status-badge";
import { describeBalance, describeSettled } from "./plan-balance";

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

/** The height of a card, in rem: always the same, but for the one with the latest news. */
export const CARD_HEIGHT = 14;
export const LATEST_CARD_HEIGHT = 18;

type PlanCardProps = PlanSummary & {
  /** The Plan with the latest news has a larger card. */
  latest?: boolean;
  /** Only the name, for screen readers: a card that is out of sight in the card holder. */
  folded?: boolean;
  tabIndex?: number;
} & ({ href: string; onSelect?: never } | { href?: never; onSelect: () => void });

/** A Plan in the list. The whole card opens it. */
export function PlanCard({
  href,
  onSelect,
  latest = false,
  folded = false,
  tabIndex,
  ...plan
}: PlanCardProps) {
  const style = {
    "--card": `${latest ? LATEST_CARD_HEIGHT : CARD_HEIGHT}rem`,
  } as CSSProperties;
  const className = folded
    ? undefined
    : "yq-press flex h-(--card) w-full flex-col overflow-hidden rounded-lg bg-surface p-1.5 text-center text-ink focus-visible:-outline-offset-3 max-xs:h-auto";
  const content = folded ? plan.name : <CardContent latest={latest} {...plan} />;

  return href === undefined ? (
    <button
      type="button"
      onClick={onSelect}
      tabIndex={tabIndex}
      className={className}
      style={style}
    >
      {content}
    </button>
  ) : (
    <Link
      href={href}
      prefetch={folded ? false : undefined}
      transitionTypes={[TRAVEL]}
      tabIndex={tabIndex}
      className={className}
      style={style}
    >
      {content}
    </Link>
  );
}

// Inside a link or a button, so everything below is a <span>.
function CardContent({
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
  latest,
}: PlanSummary & { latest: boolean }) {
  const { label, tone } = describeBalance(amountMinor);
  // One line in every card, so all of them measure the same: what waits for an answer goes first.
  const status =
    toConfirm > 0 ? (
      <StatusBadge status="awaiting">
        <span>
          {toConfirm}{" "}
          <span className={latest ? undefined : "sr-only"}>
            {toConfirm === 1 ? "pago " : "pagos "}
          </span>
          por confirmar
        </span>
      </StatusBadge>
    ) : (
      describeSettled(settledCount, memberCount, hasMovements)
    );
  const progress = hasMovements ? <Progress value={settledCount} total={memberCount} /> : null;
  const amount = (
    <PlanTravel id={id} part="balance">
      <span className="inline-flex">
        <RollingAmount amountMinor={amountMinor} currency={currency} tone={tone} size="md" />
      </span>
    </PlanTravel>
  );

  return (
    <>
      <span className="relative flex min-h-0 flex-1 flex-col pt-6 max-xs:flex-none">
        <PlanTravel id={id} part="ticket">
          <TicketPanel
            mood={mood}
            className="min-h-0 flex-1 rounded-b-[1.4375rem] pt-4 max-xs:h-41 max-xs:flex-none"
          />
        </PlanTravel>
        <span className="yq-plan-name">
          <span aria-hidden className="shrink-0">
            {emoji}
          </span>
          <OneLine>{name}</OneLine>
        </span>
      </span>
      {latest ? (
        <span className="@container flex flex-col items-center px-3 pt-2.5 pb-2">
          <span className="text-body-sm text-ink-muted">{label}</span>
          {amount}
          <span className="mt-2 mb-1.5 w-full">{progress}</span>
          <span className="text-body-sm text-ink-muted">{status}</span>
        </span>
      ) : (
        <span className="flex items-end justify-between gap-3 px-3 pt-2.5 pb-2 text-left max-xs:flex-col max-xs:items-stretch max-xs:text-center">
          <span className="@container flex min-w-0 flex-1 flex-col items-start max-xs:items-center">
            <span className="text-body-sm text-ink-muted">{label}</span>
            {amount}
          </span>
          <span className="flex shrink-0 flex-col items-end gap-2 pb-1.5 max-xs:items-center">
            <span className="text-caption text-ink-muted">{status}</span>
            {progress}
          </span>
        </span>
      )}
    </>
  );
}
