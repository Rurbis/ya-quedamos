"use client";

import { useState, type ReactNode } from "react";
import { useJoinRequests } from "@/components/invitations/join-requests";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { AnswerSettlement } from "@/components/settlements/answer-settlement";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import type { JoinRequest } from "@/lib/plans/plans";
import { settlementsToAnswer } from "@/lib/settlements/settle-plan";
import type { Settlement } from "@/lib/settlements/settlements";
import { MemberAvatar } from "./plan-members";
import { usePlan } from "./plan-provider";

/** With more than these, the balance would leave the screen. */
const SHOWN = 2;

function Item({
  avatar,
  text,
  action,
  children,
}: Readonly<{ avatar?: ReactNode; text: ReactNode; action?: ReactNode; children?: ReactNode }>) {
  return (
    <li className="flex flex-col gap-3 py-3.5">
      <div className="flex items-center gap-3 max-xs:flex-col max-xs:items-stretch">
        <span aria-hidden className="flex shrink-0 max-xs:hidden">
          {avatar}
        </span>
        <p className="min-w-0 flex-1 text-body leading-snug wrap-anywhere">{text}</p>
        {action}
      </div>
      {children}
    </li>
  );
}

/**
 * What waits for an answer of this person: payments that somebody says they made, and people who want to
 * come in. It goes over everything else in the Plan, so nobody has to look for it. Nothing when there is
 * nothing to answer.
 */
export function PlanAttention({ onAnswered }: Readonly<{ onAnswered: () => void }>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const photos = usePhotoUrls(plan.members.map(({ photoPath }) => photoPath));
  const { joinRequests, photoOf, choose, sheet } = useJoinRequests();
  const [showsAll, setShowsAll] = useState(false);

  function payment(settlement: Settlement) {
    const payer = plan.members.find(({ id }) => id === settlement.fromId);
    const name = nameOf(crowd, settlement.fromId);
    const isMine = settlement.toId === plan.me.id;
    const paid = isMine ? "te pagó" : "le pagó";
    return (
      <Item
        key={settlement.id}
        avatar={payer ? <MemberAvatar member={payer} photos={photos} /> : null}
        text={
          <>
            {settlement.authorId === settlement.fromId
              ? `${name} dice que ${paid} `
              : `Se anotó que ${name} ${paid} `}
            <b className="font-semibold whitespace-nowrap tabular-nums">
              {formatMoney(settlement.amountMinor, plan.currency)}
            </b>
            {isMine ? null : ` a ${nameOf(crowd, settlement.toId)}`}
          </>
        }
      >
        <AnswerSettlement settlement={settlement} onBrand onAnswered={onAnswered} />
      </Item>
    );
  }

  const request = (asked: JoinRequest) => (
    <Item
      key={asked.id}
      avatar={
        <Avatar name={asked.name} colorIndex={plan.members.length} photoUrl={photoOf(asked)} />
      }
      text={
        <>
          <b className="font-semibold">{asked.name}</b> quiere unirse
        </>
      }
      action={
        <Button size="sm" variant="onBrand" onClick={() => choose(asked)}>
          Contestar<span className="sr-only"> a {asked.name}</span>
        </Button>
      }
    />
  );

  const items = [
    ...settlementsToAnswer(plan).map(payment),
    ...(plan.isReadOnly ? [] : joinRequests.map(request)),
  ];
  const hidden = showsAll ? 0 : Math.max(items.length - SHOWN, 0);

  return (
    <>
      {items.length > 0 ? (
        <section
          aria-label="Esperan tu respuesta"
          className="yq-over-ticket-notice yq-enter rounded-lg bg-brand px-4 text-on-brand"
        >
          <ul className="divide-y divide-on-brand/25">{items.slice(0, items.length - hidden)}</ul>
          {hidden > 0 ? (
            <Button
              size="sm"
              variant="onBrandOutline"
              className="mb-3.5 w-full"
              onClick={() => setShowsAll(true)}
            >
              Ver {hidden} más
            </Button>
          ) : null}
        </section>
      ) : null}
      {sheet}
    </>
  );
}
