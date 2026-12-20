"use client";

import { Split, Trash2 } from "lucide-react";
import { useId, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { MoneyField, TextField } from "@/components/ui/field";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { nameOf, type Crowd } from "@/lib/expenses/describe-expense";
import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import {
  MAX_ITEM_NAME_LENGTH,
  cleanItemName,
  unitsOf,
  type DraftItem,
  type ExpenseItem,
} from "@/lib/expenses/items";
import { decimalText } from "@/lib/money/format-money";
import { parseMoney } from "@/lib/money/parse-money";
import type { Member } from "@/lib/plans/plans";
import { findNameProblem } from "@/lib/profile/display-name";
import { PersonCheck } from "./person-check";

type ItemSheetProps = LayerState & {
  /** The one to change. Null adds a new one. */
  item: DraftItem | null;
  people: readonly Member[];
  crowd: Crowd;
  photos: Record<string, string>;
  currency: string;
  /** Who a new one belongs to, unless they say otherwise. */
  initialMemberIds: readonly string[];
  /** How many more items fit in the expense. */
  roomFor: number;
  onSave: (item: ExpenseItem) => void;
  onSeparate: (item: DraftItem) => void;
  onRemove: (item: DraftItem) => void;
};

function readPrice(text: string, currency: string): number | null {
  const price = parseMoney(text, currency);
  return price !== null && price > 0 && price <= MAX_AMOUNT_MINOR ? price : null;
}

/** One item: what it was, how much it cost and who had it. */
export function ItemSheet({
  open,
  onOpenChange,
  item,
  people,
  crowd,
  photos,
  currency,
  initialMemberIds,
  roomFor,
  onSave,
  onSeparate,
  onRemove,
}: Readonly<ItemSheetProps>) {
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(item ? decimalText(item.amountMinor, currency) : "");
  const [memberIds, setMemberIds] = useState(item?.memberIds ?? initialMemberIds);
  const [tried, setTried] = useState(false);

  const cleanName = cleanItemName(name);
  const hasName = findNameProblem(cleanName, MAX_ITEM_NAME_LENGTH) === null;
  const amountMinor = readPrice(price, currency);
  const units = item ? unitsOf(item.name) : 1;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (!hasName) nameRef.current?.focus();
    else if (amountMinor === null) priceRef.current?.focus();
    else {
      onSave({ name: cleanName, amountMinor, memberIds });
      onOpenChange(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Editar artículo" : "Agregar artículo"}
      footer={
        <Button block type="submit" form={formId}>
          {item ? "Guardar artículo" : "Agregar"}
        </Button>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
        <TextField
          ref={nameRef}
          data-autofocus
          label="¿Qué fue?"
          placeholder="Tacos al pastor, 3 × Cerveza…"
          autoComplete="off"
          enterKeyHint="next"
          maxLength={MAX_ITEM_NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={tried && !hasName ? "Escribe qué fue, por ejemplo Tacos" : undefined}
        />
        <MoneyField
          ref={priceRef}
          label="¿Cuánto costó?"
          currency={currency}
          maxLength={16}
          placeholder="0"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          error={
            tried && amountMinor === null ? "Escribe cuánto costó, por ejemplo 85.50" : undefined
          }
        />
        <fieldset className="min-w-0">
          <legend className="text-label text-ink">¿Quién lo pidió?</legend>
          <p className="mt-0.5 text-body-sm text-ink-muted">
            Si eliges a varias personas, pagan partes iguales.
          </p>
          <ul className="mt-1 divide-y divide-line">
            {people.map((member) => (
              <PersonCheck
                key={member.id}
                member={member}
                name={nameOf(crowd, member.id)}
                photos={photos}
                checked={memberIds.includes(member.id)}
                onToggle={() =>
                  setMemberIds(
                    // In order of arrival, whatever the order they were marked in.
                    people
                      .map(({ id }) => id)
                      .filter((id) => memberIds.includes(id) !== (id === member.id)),
                  )
                }
              />
            ))}
          </ul>
        </fieldset>
        {item ? (
          <div className="flex flex-wrap gap-2">
            {units > 1 && units - 1 <= roomFor ? (
              <Button
                size="sm"
                variant="secondary"
                icon={<Split aria-hidden />}
                onClick={() => {
                  onSeparate(item);
                  onOpenChange(false);
                }}
              >
                Separar en {units}
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="quiet"
              icon={<Trash2 aria-hidden />}
              onClick={() => {
                onRemove(item);
                onOpenChange(false);
              }}
            >
              Quitar artículo
            </Button>
          </div>
        ) : null}
      </form>
    </Sheet>
  );
}
