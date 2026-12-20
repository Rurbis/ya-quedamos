"use client";

import { CircleAlert, CircleCheck, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { MemberAvatar } from "@/components/plan/plan-members";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Button, IconButton } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { InlineField } from "@/components/ui/field";
import { RadioList } from "@/components/ui/radio-list";
import { ChipGroup, SegmentedControl } from "@/components/ui/segmented-control";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import {
  describeProblem,
  formatPercent,
  nameOf,
  type Crowd,
} from "@/lib/expenses/describe-expense";
import type { DraftReading, Entries, ExpenseDraft, Problem } from "@/lib/expenses/draft";
import { MAX_SHARES, SPLIT_METHODS, type SplitMethod } from "@/lib/expenses/expenses";
import { currencySymbol, formatMoney } from "@/lib/money/format-money";
import type { Member } from "@/lib/plans/plans";
import { cx } from "@/lib/cx";
import { ItemsSplit } from "./items-split";
import { PersonCheck } from "./person-check";

/*
 * The two steps of an expense that hardly ever change: who paid and how it is split. Each one is a sheet
 * over the form and writes straight into its draft, so closing it any way keeps what was typed.
 */

type PeopleSheetProps = LayerState & {
  draft: ExpenseDraft;
  reading: DraftReading;
  /** Who can take part, in order of arrival. */
  people: readonly Member[];
  crowd: Crowd;
  currency: string;
  onChange: (changes: Partial<ExpenseDraft>) => void;
};

const entered = (entries: Entries, memberId: string, text: string): Entries => ({
  ...entries,
  [memberId]: text,
});

const isUnreadable = (problem: Problem | null, memberId: string) =>
  problem?.kind === "unreadable" && problem.memberIds.includes(memberId);

/** Whether it adds up, always at the same place. Read aloud as it changes. */
function Tally({ problem, children }: Readonly<{ problem: string | null; children: ReactNode }>) {
  return (
    <p
      role="status"
      className={cx(
        "flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-1.5 text-center text-label tabular-nums [&_svg]:size-4.5 [&_svg]:shrink-0",
        problem ? "bg-warning/12 text-warning" : "bg-positive/12 text-positive",
      )}
    >
      {problem ? <CircleAlert aria-hidden /> : <CircleCheck aria-hidden />}
      <span className="min-w-0">{problem ?? children}</span>
    </p>
  );
}

function PersonRow({
  name,
  detail,
  avatar,
  children,
}: Readonly<{ name: string; detail?: ReactNode; avatar: ReactNode; children: ReactNode }>) {
  return (
    <li className="flex min-h-16.5 items-center gap-3 py-2 max-xs:flex-wrap">
      <span aria-hidden className="flex shrink-0 max-xs:hidden">
        {avatar}
      </span>
      <span className="flex min-w-0 flex-1 flex-col max-xs:basis-full">
        <span className="text-body leading-tight font-semibold wrap-anywhere text-ink">{name}</span>
        {detail ? <span className="text-caption text-ink-muted tabular-nums">{detail}</span> : null}
      </span>
      {children}
    </li>
  );
}

function StepFooter({
  problem,
  summary,
  onDone,
}: Readonly<{ problem: string | null; summary: ReactNode; onDone: () => void }>) {
  return (
    <div className="flex flex-col gap-3">
      <Tally problem={problem}>{summary}</Tally>
      <Button block onClick={onDone}>
        Listo
      </Button>
    </div>
  );
}

const PAYER_MODES = [
  { value: "one", label: "Una persona" },
  { value: "several", label: "Varias" },
];

/** Who paid: one person, or what each one of several put in. */
export function PayersSheet({
  open,
  onOpenChange,
  draft,
  reading: { amountMinor, payers, problems },
  people,
  crowd,
  currency,
  onChange,
}: Readonly<PeopleSheetProps>) {
  const photos = usePhotoUrls(people.map(({ photoPath }) => photoPath));
  const money = (value: number) => formatMoney(value, currency);
  const close = () => onOpenChange(false);
  const paidMinor = payers.reduce((total, payer) => total + payer.amountMinor, 0);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="¿Quién pagó?"
      footer={
        draft.severalPayers ? (
          <StepFooter
            problem={problems.payers && describeProblem(crowd, problems.payers, money)}
            summary={amountMinor === null ? `Suman ${money(paidMinor)}` : "Suma completa"}
            onDone={close}
          />
        ) : (
          <Button block onClick={close}>
            Listo
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-4">
        <SegmentedControl
          legend="Cuántas personas pagaron"
          hideLegend
          name="payers"
          options={PAYER_MODES}
          value={draft.severalPayers ? "several" : "one"}
          onValueChange={(value) => onChange({ severalPayers: value === "several" })}
        />
        {draft.severalPayers ? (
          <ul className="divide-y divide-line">
            {people.map((member) => (
              <PersonRow
                key={member.id}
                name={nameOf(crowd, member.id)}
                avatar={<MemberAvatar member={member} photos={photos} />}
              >
                <InlineField
                  label={
                    member.id === crowd.me ? "Cuánto pagaste tú" : `Cuánto pagó ${member.name}`
                  }
                  prefix={currencySymbol(currency)}
                  value={draft.paid[member.id] ?? ""}
                  invalid={isUnreadable(problems.payers, member.id)}
                  onChange={(event) =>
                    onChange({ paid: entered(draft.paid, member.id, event.target.value) })
                  }
                />
              </PersonRow>
            ))}
          </ul>
        ) : (
          <RadioList
            legend={<span className="sr-only">Quién pagó</span>}
            options={people.map((member) => ({
              value: member.id,
              label: nameOf(crowd, member.id),
              leading: (
                <span aria-hidden className="flex">
                  <MemberAvatar member={member} photos={photos} />
                </span>
              ),
            }))}
            value={draft.payerId}
            onValueChange={(payerId) => onChange({ payerId })}
          />
        )}
      </div>
    </Sheet>
  );
}

const METHOD_LABELS: Readonly<Record<SplitMethod, string>> = {
  equal: "Iguales",
  exact: "Montos",
  percent: "Por %",
  shares: "Porciones",
  items: "Artículos",
};

/** The ones people use the most go first: not all of them fit at once on a phone. */
const METHODS = (["equal", "items", "exact", "percent", "shares"] as const).map((value) => ({
  value,
  label: METHOD_LABELS[value],
}));

const METHOD_HELP: Readonly<Record<SplitMethod, string>> = {
  equal: "Quita a quien no participa.",
  exact: "Escribe cuánto le toca a cada quien.",
  percent: "Entre todos tienen que sumar 100 %.",
  shares: "Si alguien cuenta doble, ponle 2. Con 0 no participa.",
  items: "Elige a una persona y toca lo que pidió. Lo que toquen varias se comparte.",
};

type ControlProps = Pick<PeopleSheetProps, "draft" | "crowd" | "currency" | "onChange"> & {
  member: Member;
  invalid: boolean;
};

/** What somebody has next to their name, depending on how the expense is split. */
function SplitControl({ draft, member, crowd, currency, invalid, onChange }: ControlProps) {
  const { id, name } = member;
  const isMe = id === crowd.me;

  if (draft.method === "shares") {
    const count = draft.shares[id] ?? 0;
    const whom = isMe ? "ti" : name;
    const set = (next: number) =>
      onChange({
        shares: { ...draft.shares, [id]: Math.min(MAX_SHARES, Math.max(0, next)) },
      });
    return (
      <span role="group" aria-label={`Porciones para ${whom}`} className="flex items-center">
        <IconButton
          label={`Una porción menos para ${whom}`}
          icon={<Minus aria-hidden />}
          aria-disabled={count === 0}
          className="aria-disabled:opacity-45"
          onClick={() => set(count - 1)}
        />
        <output className="min-w-7 text-center text-heading text-ink tabular-nums">{count}</output>
        <IconButton
          label={`Una porción más para ${whom}`}
          icon={<Plus aria-hidden />}
          aria-disabled={count === MAX_SHARES}
          className="aria-disabled:opacity-45"
          onClick={() => set(count + 1)}
        />
      </span>
    );
  }

  const isPercent = draft.method === "percent";
  return (
    <InlineField
      label={isMe ? "Cuánto te toca a ti" : `Cuánto le toca a ${name}`}
      prefix={isPercent ? undefined : currencySymbol(currency)}
      suffix={isPercent ? "%" : undefined}
      value={(isPercent ? draft.percent : draft.exact)[id] ?? ""}
      invalid={invalid}
      onChange={({ target }) =>
        onChange(
          isPercent
            ? { percent: entered(draft.percent, id, target.value) }
            : { exact: entered(draft.exact, id, target.value) },
        )
      }
    />
  );
}

/** Who takes part in equal parts: the whole row turns each person on and off. */
function EqualParts({
  draft,
  people,
  crowd,
  photos,
  partOf,
  onChange,
}: Pick<PeopleSheetProps, "draft" | "people" | "crowd" | "onChange"> & {
  photos: Record<string, string>;
  partOf: (memberId: string) => string | undefined;
}) {
  const { included } = draft;
  const isEverybody = people.every(({ id }) => included.includes(id));
  return (
    <div>
      <ul className="divide-y divide-line">
        {people.map((member) => {
          const { id } = member;
          const takesPart = included.includes(id);
          return (
            <PersonCheck
              key={id}
              member={member}
              name={nameOf(crowd, id)}
              photos={photos}
              checked={takesPart}
              onToggle={() =>
                onChange({
                  included: takesPart
                    ? included.filter((other) => other !== id)
                    : [...included, id],
                })
              }
            >
              {partOf(id) ?? (takesPart ? null : "no participa")}
            </PersonCheck>
          );
        })}
      </ul>
      {people.length > 2 ? (
        <Button
          size="sm"
          variant="quiet"
          className="-ml-2"
          onClick={() => onChange({ included: isEverybody ? [] : people.map(({ id }) => id) })}
        >
          {isEverybody ? "Quitar a todos" : "Elegir a todos"}
        </Button>
      ) : null}
    </div>
  );
}

/** Between whom and how the expense is split. */
export function SplitSheet({
  open,
  onOpenChange,
  draft,
  reading: { amountMinor, split, parts, problems },
  people,
  crowd,
  currency,
  onChange,
}: Readonly<PeopleSheetProps>) {
  const photos = usePhotoUrls(people.map(({ photoPath }) => photoPath));
  const { method } = draft;
  const money = (value: number) => formatMoney(value, currency);
  const partOf = (memberId: string) => {
    const part = parts.get(memberId);
    return part === undefined ? undefined : money(part);
  };

  const count = split.length === 1 ? "1 persona" : `${split.length} personas`;
  const total = split.reduce((sum, { value }) => sum + value, 0);
  const summary: Record<SplitMethod, string> = {
    equal: `Entre ${count}`,
    shares: total === 1 ? "1 porción" : `${total} porciones entre ${count}`,
    percent: "Suman 100 %",
    exact: amountMinor === null ? `Suman ${money(total)}` : "Suma completa",
    items: `${draft.items.length === 1 ? "1 artículo" : `${draft.items.length} artículos`} entre ${count}`,
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="¿Cómo se divide?"
      footer={
        <StepFooter
          problem={
            problems.split &&
            describeProblem(crowd, problems.split, method === "percent" ? formatPercent : money)
          }
          summary={summary[method]}
          onDone={() => onOpenChange(false)}
        />
      }
    >
      <div className="flex flex-col gap-3">
        <ChipGroup
          legend="Forma de dividir"
          hideLegend
          name="method"
          options={METHODS}
          value={method}
          onValueChange={(value) => {
            const next = SPLIT_METHODS.find((option) => option === value);
            if (next) onChange({ method: next });
          }}
        />
        <p className="text-body-sm text-ink-muted">{METHOD_HELP[method]}</p>
        {method === "equal" ? (
          <EqualParts {...{ draft, people, crowd, photos, partOf, onChange }} />
        ) : method === "items" ? (
          <ItemsSplit
            {...{ draft, people, crowd, currency, photos, partOf, onChange }}
            amountMinor={amountMinor}
          />
        ) : (
          <ul className="divide-y divide-line">
            {people.map((member) => (
              <PersonRow
                key={member.id}
                name={nameOf(crowd, member.id)}
                detail={method === "exact" ? undefined : partOf(member.id)}
                avatar={<MemberAvatar member={member} photos={photos} />}
              >
                <SplitControl
                  {...{ draft, member, crowd, currency, onChange }}
                  invalid={isUnreadable(problems.split, member.id)}
                />
              </PersonRow>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
