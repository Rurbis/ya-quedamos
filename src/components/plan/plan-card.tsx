import Link from "next/link";
import { ViewTransition, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { RollingAmount } from "@/components/ui/amount";
import { OneLine } from "@/components/ui/one-line";
import { StatusBadge } from "@/components/ui/status-badge";
import { planTone } from "@/lib/plans/plan-tone";
import { describeSettled, describeStanding } from "./plan-balance";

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

/** The height of every card, in rem. */
export const CARD_HEIGHT = 9;

type PlanCardProps = PlanSummary & {
  /** Only the name, for screen readers: a card that is out of sight in the card holder. */
  folded?: boolean;
  tabIndex?: number;
} & ({ href: string; onSelect?: never } | { href?: never; onSelect: () => void });

/** A Plan in the list, like the main card but shorter and of its own color. All of it opens it. */
export function PlanCard({ href, onSelect, folded = false, tabIndex, ...plan }: PlanCardProps) {
  const style = { "--card": `${CARD_HEIGHT}rem` } as CSSProperties;
  const className = folded
    ? undefined
    : "yq-press relative flex h-(--card) w-full overflow-hidden rounded-lg text-left text-on-brand focus-visible:-outline-offset-5 focus-visible:outline-on-brand max-xs:h-auto";
  const content = folded ? plan.name : <CardContent {...plan} />;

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
  amountMinor,
  currency,
  settledCount,
  memberCount,
  hasMovements = true,
  toConfirm = 0,
}: PlanSummary) {
  // What waits for an answer goes first.
  const status =
    toConfirm > 0 ? (
      <StatusBadge status="awaiting">
        <span>
          {toConfirm} <span className="sr-only">{toConfirm === 1 ? "pago " : "pagos "}</span>
          por confirmar
        </span>
      </StatusBadge>
    ) : (
      describeSettled(settledCount, memberCount, hasMovements)
    );

  return (
    <>
      <PlanTravel id={id} part="ticket">
        <span className="yq-plan-face" data-tone={planTone(id)}>
          <LogoMark className="absolute -bottom-20 -left-12 size-48 -rotate-12 opacity-10" />
        </span>
      </PlanTravel>
      <span className="relative flex min-w-0 flex-1 flex-col px-4 pt-3 pb-3.5">
        <span className="yq-plan-name">
          <span aria-hidden className="yq-plan-emoji">
            {emoji}
          </span>
          <OneLine>{name}</OneLine>
        </span>
        <span className="yq-plan-facts mt-auto flex items-end justify-between gap-3 max-xs:flex-col max-xs:items-stretch max-xs:pt-3">
          <span className="shrink-0 pb-1 text-caption">{status}</span>
          <span className="@container flex min-w-0 flex-1 flex-col items-end max-xs:items-start">
            <span className="text-label">{describeStanding(amountMinor)}</span>
            <PlanTravel id={id} part="balance">
              <span className="inline-flex">
                <RollingAmount
                  amountMinor={amountMinor}
                  currency={currency}
                  tone="inherit"
                  size="md"
                />
              </span>
            </PlanTravel>
          </span>
        </span>
      </span>
    </>
  );
}
