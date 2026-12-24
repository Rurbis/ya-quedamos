"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { RollingAmount } from "@/components/ui/amount";
import { OneLine } from "@/components/ui/one-line";
import { StatusBadge } from "@/components/ui/status-badge";
import { describeCreation } from "@/lib/dates/format-date";
import { describeSettled, describeStanding, describeWaiting, planTone } from "./plan-balance";
import { PlanTravel, TRAVEL, useTakeOff } from "./plan-travel";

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
  /** People who wait for them to be let in. */
  toLetIn?: number;
  createdAt?: string;
};

/** The height of every card, in rem. */
export const CARD_HEIGHT = 9;

type PlanCardProps = PlanSummary & {
  /** Only the name, for screen readers: a card that is out of sight in the card holder. */
  folded?: boolean;
  tabIndex?: number;
} & ({ href: string; onSelect?: never } | { href?: never; onSelect: () => void });

/** A Plan in the list, like the main card but shorter and in the color of your balance. All of it opens it. */
export function PlanCard({ href, onSelect, folded = false, tabIndex, ...plan }: PlanCardProps) {
  const { leaving, takeOff } = useTakeOff(plan.id);
  const style = { "--card": `${CARD_HEIGHT}rem` } as CSSProperties;
  const className = folded
    ? undefined
    : "yq-press relative flex h-(--card) w-full overflow-hidden rounded-lg text-left text-on-brand focus-visible:-outline-offset-5 focus-visible:outline-on-brand max-xs:h-auto";
  const content = folded ? plan.name : <CardContent {...plan} leaving={leaving} />;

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
      onNavigate={takeOff}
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
  toLetIn = 0,
  createdAt,
  leaving,
}: PlanSummary & { leaving: boolean }) {
  // What waits for an answer goes first.
  const waiting = describeWaiting(toConfirm, toLetIn);

  return (
    <>
      <PlanTravel id={id} part="ticket" leaving={leaving}>
        <span className="yq-plan-face" data-tone={planTone(amountMinor)}>
          <LogoMark className="absolute -bottom-20 -left-12 size-48 -rotate-12 opacity-10" />
        </span>
      </PlanTravel>
      <span className="relative flex min-w-0 flex-1 flex-col px-4 pt-3 pb-3.5">
        <span className="yq-plan-name">
          <span aria-hidden className="yq-plan-emoji">
            {emoji}
          </span>
          <OneLine className="flex-1">{name}</OneLine>
          {/* Next to the name, so it also shows on a card that is under others in the card holder. */}
          {waiting ? (
            <span aria-hidden className="yq-plan-mark yq-pop-in">
              {waiting.count}
            </span>
          ) : null}
        </span>
        <span className="yq-plan-facts mt-auto flex items-end justify-between gap-3 max-xs:flex-col max-xs:items-stretch max-xs:pt-3">
          <span className="flex shrink-0 flex-col items-start gap-1 pb-1 text-caption">
            {createdAt ? (
              <span className="text-micro font-normal">
                {describeCreation(new Date(createdAt))}
              </span>
            ) : null}
            {waiting ? (
              <StatusBadge status="awaiting">
                <span aria-hidden>{waiting.short}</span>
                <span className="sr-only">{waiting.full}</span>
              </StatusBadge>
            ) : (
              <span>{describeSettled(settledCount, memberCount, hasMovements)}</span>
            )}
          </span>
          <span className="@container flex min-w-0 flex-1 flex-col items-end max-xs:items-start">
            <span className="text-label">{describeStanding(amountMinor)}</span>
            <PlanTravel id={id} part="balance" leaving={leaving}>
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
