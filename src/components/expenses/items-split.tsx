"use client";

import { BadgePercent, Pencil, Plus, Users } from "lucide-react";
import { useId, useState } from "react";
import { MemberAvatar } from "@/components/plan/plan-members";
import { Button, IconButton } from "@/components/ui/button";
import { cx } from "@/lib/cx";
import { nameGroup, nameOf, type Crowd } from "@/lib/expenses/describe-expense";
import type { ExpenseDraft } from "@/lib/expenses/draft";
import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import { listExtras, sumExtras, type BillLine } from "@/lib/expenses/extras";
import { MAX_ITEMS, newItem, separateUnits, sumItems, type DraftItem } from "@/lib/expenses/items";
import { decimalText, formatMoney } from "@/lib/money/format-money";
import type { Member } from "@/lib/plans/plans";
import { ExtrasSheet } from "./extras-sheet";
import { ItemSheet } from "./item-sheet";

type ItemsSplitProps = {
  draft: ExpenseDraft;
  amountMinor: number | null;
  /** Who can take part, in order of arrival. */
  people: readonly Member[];
  crowd: Crowd;
  currency: string;
  photos: Record<string, string>;
  /** What somebody pays so far, already written. */
  partOf: (memberId: string) => string | undefined;
  onChange: (changes: Partial<ExpenseDraft>) => void;
};

/** Whose items are being marked. Each person shows what they have so far. */
function PersonPicker({
  people,
  crowd,
  photos,
  partOf,
  value,
  onValueChange,
}: Pick<ItemsSplitProps, "people" | "crowd" | "photos" | "partOf"> & {
  value: string;
  onValueChange: (memberId: string) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">¿De quién es lo que vas a tocar?</legend>
      <div className="-mx-(--chip-bleed,0px) flex [scrollbar-width:none] gap-1 overflow-x-auto px-(--chip-bleed,0px) py-1 md:flex-wrap">
        {people.map((member) => (
          <label
            key={member.id}
            className={cx(
              "yq-press relative flex max-w-32 min-w-20 shrink-0 cursor-pointer flex-col items-center gap-1 rounded-md px-2 py-2.5 text-center",
              "border-[1.5px] border-transparent has-checked:border-brand-ink has-checked:bg-brand-tint",
              "has-focus-visible:outline-[2.5px] has-focus-visible:outline-offset-3 has-focus-visible:outline-brand-ink",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={value === member.id}
              onChange={() => onValueChange(member.id)}
              className="sr-only"
            />
            <span aria-hidden className="flex">
              <MemberAvatar member={member} photos={photos} />
            </span>
            <span className="max-w-full text-caption leading-tight font-semibold wrap-anywhere text-ink">
              {nameOf(crowd, member.id)}
            </span>
            <span className="text-micro whitespace-nowrap text-ink-muted tabular-nums">
              {partOf(member.id) ?? "nada aún"}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ItemRow({
  item,
  crowd,
  price,
  isTheirs,
  onToggle,
  onEdit,
}: Readonly<{
  item: DraftItem;
  crowd: Crowd;
  price: string;
  isTheirs: boolean;
  onToggle: () => void;
  onEdit: () => void;
}>) {
  const isLoose = item.memberIds.length === 0;
  return (
    <li className="flex items-center gap-1">
      <label className="flex min-h-16.5 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 max-xs:flex-wrap">
        <input
          type="checkbox"
          checked={isTheirs}
          onChange={onToggle}
          className="size-5.5 shrink-0 cursor-pointer accent-brand"
        />
        <span className="flex min-w-0 flex-1 flex-col max-xs:basis-full">
          <span className="text-body leading-tight font-semibold wrap-anywhere text-ink">
            {item.name}
          </span>
          <span className={cx("text-caption", isLoose ? "text-warning" : "text-ink-muted")}>
            {isLoose ? "¿Quién lo pidió?" : nameGroup(crowd, item.memberIds)}
          </span>
        </span>
        <span className="text-body text-ink tabular-nums">{price}</span>
      </label>
      <IconButton
        label={`Editar ${item.name}`}
        icon={<Pencil aria-hidden />}
        className="-mr-3 [&_svg]:size-5"
        onClick={onEdit}
      />
    </li>
  );
}

/** The whole bill: the items, what is added or taken off, and what is paid. */
function ItemsTotal({
  itemsMinor,
  extras,
  amountMinor,
  currency,
}: Readonly<{
  itemsMinor: number;
  extras: readonly BillLine[];
  amountMinor: number | null;
  currency: string;
}>) {
  const money = (value: number) => formatMoney(value, currency);
  const isLess = extras.reduce((sum, line) => sum + line.amountMinor, 0) < 0;
  const row = "flex flex-wrap items-baseline justify-between gap-x-4 text-body";
  return (
    <div className="flex flex-col gap-1">
      <dl className="flex flex-col gap-1 tabular-nums">
        <div className={row}>
          <dt className="text-ink-muted">Artículos</dt>
          <dd className="font-semibold text-ink">{money(itemsMinor)}</dd>
        </div>
        {extras.map((line) => (
          <div key={line.label} className={row}>
            <dt className="text-ink-muted">{line.label}</dt>
            <dd className="font-semibold text-ink">{money(line.amountMinor)}</dd>
          </div>
        ))}
        {extras.length > 0 && amountMinor !== null ? (
          <div className={row}>
            <dt className="font-semibold text-ink">Total</dt>
            <dd className="font-semibold text-ink">{money(amountMinor)}</dd>
          </div>
        ) : null}
      </dl>
      {extras.length > 0 ? (
        <p className="text-body-sm text-ink-muted">
          {isLess ? "Se descuenta" : "Se reparte"} solo, según lo que pidió cada quien.
        </p>
      ) : null}
    </div>
  );
}

/** Who had what: first the person, then everything that was theirs. */
export function ItemsSplit({
  draft: { items, extras },
  amountMinor,
  people,
  crowd,
  currency,
  photos,
  partOf,
  onChange,
}: Readonly<ItemsSplitProps>) {
  const [chosenId, setChosenId] = useState(crowd.me);
  // Another one each time it opens: it starts from the item as it is now.
  const [sheet, setSheet] = useState<{ open: boolean; number: number; item: DraftItem | null }>({
    open: false,
    number: 0,
    item: null,
  });
  const [bill, setBill] = useState({ open: false, number: 0 });
  const openItem = (item: DraftItem | null) =>
    setSheet(({ number }) => ({ open: true, number: number + 1, item }));

  const ids = people.map(({ id }) => id);
  const chosen = ids.includes(chosenId) ? chosenId : (ids[0] ?? "");
  const loose = items.filter(({ memberIds }) => memberIds.length === 0).length;
  const itemsMinor = sumItems(items);
  const billMinor = itemsMinor + sumExtras(extras);
  const lines = listExtras(extras, itemsMinor, amountMinor);

  const change = (id: string, next: (item: DraftItem) => DraftItem[]) =>
    onChange({ items: items.flatMap((item) => (item.id === id ? next(item) : [item])) });
  const toggle = (id: string) =>
    change(id, (item) => [
      {
        ...item,
        // In order of arrival, whatever the order they were marked in.
        memberIds: ids.filter((member) => item.memberIds.includes(member) !== (member === chosen)),
      },
    ]);

  return (
    <div className="flex flex-col gap-3">
      <PersonPicker
        {...{ people, crowd, photos, partOf }}
        value={chosen}
        onValueChange={setChosenId}
      />
      {items.length > 0 ? (
        <ul
          aria-label={
            chosen === crowd.me ? "Lo que pediste tú" : `Lo que pidió ${nameOf(crowd, chosen)}`
          }
          className="divide-y divide-line border-y border-line"
        >
          {items.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              crowd={crowd}
              price={formatMoney(item.amountMinor, currency)}
              isTheirs={item.memberIds.includes(chosen)}
              onToggle={() => toggle(item.id)}
              onEdit={() => openItem(item)}
            />
          ))}
        </ul>
      ) : (
        <p className="rounded-md bg-panel px-4 py-5 text-center text-body text-ink-muted">
          Escribe lo que hubo en la cuenta, o escanea el ticket para que se llene solo.
        </p>
      )}
      {items.length > 0 ? (
        <ItemsTotal extras={lines} {...{ itemsMinor, amountMinor, currency }} />
      ) : null}
      <div className="flex flex-wrap gap-2">
        {items.length < MAX_ITEMS ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<Plus aria-hidden />}
            onClick={() => openItem(null)}
          >
            Agregar artículo
          </Button>
        ) : null}
        {items.length > 0 && itemsMinor <= MAX_AMOUNT_MINOR ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<BadgePercent aria-hidden />}
            onClick={() => setBill(({ number }) => ({ open: true, number: number + 1 }))}
          >
            {lines.length > 0 ? "Editar" : "Agregar"} descuento o propina
          </Button>
        ) : null}
        {loose > 0 ? (
          <Button
            size="sm"
            variant="secondary"
            icon={<Users aria-hidden />}
            onClick={() =>
              onChange({
                items: items.map((item) =>
                  item.memberIds.length > 0 ? item : { ...item, memberIds: crowd.current },
                ),
              })
            }
          >
            Lo que falta, entre todos
          </Button>
        ) : null}
        {items.length === 0 ||
        billMinor === amountMinor ||
        billMinor <= 0 ||
        billMinor > MAX_AMOUNT_MINOR ? null : (
          <Button
            size="sm"
            variant="quiet"
            onClick={() => onChange({ amount: decimalText(billMinor, currency) })}
          >
            Usar {formatMoney(billMinor, currency)} como total
          </Button>
        )}
      </div>
      <ItemSheet
        key={`item-${sheet.number}`}
        open={sheet.open}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        item={sheet.item}
        {...{ people, crowd, photos, currency }}
        initialMemberIds={[chosen]}
        roomFor={MAX_ITEMS - items.length}
        onSave={(saved) => {
          const { item } = sheet;
          if (item) change(item.id, () => [{ ...saved, id: item.id }]);
          else onChange({ items: [...items, newItem(saved)] });
        }}
        onSeparate={(item) => change(item.id, separateUnits)}
        onRemove={(item) => change(item.id, () => [])}
      />
      <ExtrasSheet
        key={`bill-${bill.number}`}
        open={bill.open}
        onOpenChange={(open) => setBill((current) => ({ ...current, open }))}
        {...{ extras, itemsMinor, amountMinor, currency }}
        onSave={(saved, totalMinor) =>
          onChange({ extras: saved, amount: decimalText(totalMinor, currency) })
        }
      />
    </div>
  );
}
