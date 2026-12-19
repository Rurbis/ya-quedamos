"use client";

import { MemberAvatar } from "@/components/plan/plan-members";
import { usePlan } from "@/components/plan/plan-provider";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import { settlementsToAnswer } from "@/lib/settlements/settle-plan";
import { AnswerSettlement } from "./answer-settlement";

/** The payments that somebody says they made and wait for this person. Nothing when there are none. */
export function SettlementNotices({ onAnswered }: Readonly<{ onAnswered: () => void }>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const photos = usePhotoUrls(plan.members.map(({ photoPath }) => photoPath));
  const waiting = settlementsToAnswer(plan);
  if (waiting.length === 0) return null;

  return (
    <ul aria-label="Pagos por confirmar" className="flex flex-col gap-3.5">
      {waiting.map((settlement) => {
        const payer = plan.members.find(({ id }) => id === settlement.fromId);
        const name = nameOf(crowd, settlement.fromId);
        const isMine = settlement.toId === plan.me.id;
        const paid = isMine ? "te pagó" : "le pagó";
        return (
          <li
            key={settlement.id}
            className="flex flex-col gap-3 rounded-[1.5rem] bg-brand-tint p-3.5 inset-ring-[1.5px] inset-ring-brand-ink/25"
          >
            <div className="flex items-center gap-3">
              {payer ? (
                <span aria-hidden className="flex shrink-0 max-xs:hidden">
                  <MemberAvatar member={payer} photos={photos} />
                </span>
              ) : null}
              <p className="min-w-0 flex-1 text-body leading-snug wrap-anywhere text-ink">
                {settlement.authorId === settlement.fromId
                  ? `${name} dice que ${paid} `
                  : `Se anotó que ${name} ${paid} `}
                <b className="font-semibold whitespace-nowrap tabular-nums">
                  {formatMoney(settlement.amountMinor, plan.currency)}
                </b>
                {isMine ? null : ` a ${nameOf(crowd, settlement.toId)}`}
              </p>
            </div>
            <AnswerSettlement settlement={settlement} onAnswered={onAnswered} />
          </li>
        );
      })}
    </ul>
  );
}
