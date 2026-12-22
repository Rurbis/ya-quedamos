import type { CSSProperties, ReactNode } from "react";
import { ExpenseIcon } from "@/components/expenses/expense-icon";
import { MemberAvatar } from "@/components/plan/plan-members";
import { usePlan } from "@/components/plan/plan-provider";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Amount, RowAmount } from "@/components/ui/amount";
import { ListCard } from "@/components/ui/list";
import { Section } from "@/components/ui/section";
import { CATEGORY_NAMES } from "@/lib/expenses/categories";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import type { Summary } from "@/lib/insights/insights";
import { formatMoney } from "@/lib/money/format-money";

/**
 * A bar that grows from the left in proportion to the largest one, which fills the row. Decorative: the
 * amount is written next to it. Something small still shows a sliver, so it does not read as zero.
 */
function RankBar({ value, max }: Readonly<{ value: number; max: number }>) {
  const ratio = max > 0 ? Math.max(value / max, value > 0 ? 0.015 : 0) : 0;
  return (
    <span aria-hidden className="block h-2.5 w-full overflow-hidden">
      <span
        className="yq-bar block h-full rounded-r-[4px] bg-brand"
        style={{ "--value": ratio } as CSSProperties}
      />
    </span>
  );
}

type RankRowProps = {
  leading: ReactNode;
  title: ReactNode;
  percent: number;
  /** A line under the title, e.g. what somebody paid. */
  details?: ReactNode;
  trailing: ReactNode;
  value: number;
  max: number;
};

/** One row of a ranking: what it is, its share of the total, its amount and its bar. */
function RankRow({ leading, title, percent, details, trailing, value, max }: RankRowProps) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex shrink-0 max-xs:hidden">{leading}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <p className="text-body leading-tight font-semibold wrap-anywhere text-ink">
              <span>{title}</span>
              <span className="font-normal text-ink-muted tabular-nums">
                {" "}
                · {percent}
                {"\u00a0%"}
              </span>
            </p>
            {details ? <p className="text-caption text-ink-muted tabular-nums">{details}</p> : null}
          </div>
          <div className="ml-auto">{trailing}</div>
        </div>
        <RankBar value={value} max={max} />
      </div>
    </li>
  );
}

/** What the money went to, the largest first. */
export function CategoryChart({ summary }: Readonly<{ summary: Summary }>) {
  const { currency } = usePlan();
  const max = summary.categories[0]?.amountMinor ?? 0;
  return (
    <Section title="Por categoría">
      <ListCard>
        <ul className="divide-y divide-line">
          {summary.categories.map(({ category, amountMinor, percent }) => (
            <RankRow
              key={category}
              leading={<ExpenseIcon category={category} />}
              title={CATEGORY_NAMES[category]}
              percent={percent}
              trailing={<Amount amountMinor={amountMinor} currency={currency} />}
              value={amountMinor}
              max={max}
            />
          ))}
        </ul>
      </ListCard>
    </Section>
  );
}

/** What falls on each person, the largest first, and what they paid. */
export function PeopleChart({ summary }: Readonly<{ summary: Summary }>) {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const photos = usePhotoUrls(plan.members.map(({ photoPath }) => photoPath));
  const max = Math.max(0, ...summary.people.map(({ partMinor }) => partMinor));
  return (
    <Section title="Por persona" description="Lo que le toca a cada quien y lo que pagó.">
      <ListCard>
        <ul className="divide-y divide-line">
          {summary.people.map(({ memberId, partMinor, paidMinor, percent }) => {
            const member = plan.members.find(({ id }) => id === memberId);
            const isMe = memberId === plan.me.id;
            const paid = formatMoney(paidMinor, plan.currency);
            let details: string;
            if (paidMinor === 0)
              details = isMe ? "No pagaste ningún gasto" : "No pagó ningún gasto";
            else details = isMe ? `Pagaste ${paid}` : `Pagó ${paid}`;
            return (
              <RankRow
                key={memberId}
                leading={member ? <MemberAvatar member={member} photos={photos} /> : null}
                title={nameOf(crowd, memberId)}
                percent={percent}
                details={details}
                trailing={
                  <RowAmount
                    label={isMe ? "te toca" : "le toca"}
                    amountMinor={partMinor}
                    currency={plan.currency}
                  />
                }
                value={partMinor}
                max={max}
              />
            );
          })}
        </ul>
      </ListCard>
    </Section>
  );
}
