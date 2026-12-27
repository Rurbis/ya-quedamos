"use client";

import { useId, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { MoneyField } from "@/components/ui/field";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import {
  EXTRA_KINDS,
  EXTRA_NAMES,
  explainRest,
  readExtras,
  type ExtraEntries,
  type ExtraKind,
  type Extras,
} from "@/lib/expenses/extras";
import { decimalText, formatMoney } from "@/lib/money/format-money";

type ExtrasSheetProps = LayerState & {
  extras: Extras;
  itemsMinor: number;
  /** The amount of the expense, if it has one yet. */
  amountMinor: number | null;
  currency: string;
  /** What the bill has, and what it adds up to with the items. */
  onSave: (extras: Extras, totalMinor: number) => void;
};

const HELP: Readonly<Partial<Record<ExtraKind, string>>> = {
  discount: "Si fue de una sola cosa, mejor baja el precio de ese artículo.",
  tax: "Solo si se suman aparte: casi siempre ya van en los precios.",
  other: "Envío, servicio, cubierto…",
};

const TOO_LARGE = "Es demasiado: el máximo son mil millones";

/** What the bill has besides the items, whether it came from a ticket or not. */
export function ExtrasSheet({
  open,
  onOpenChange,
  extras,
  itemsMinor,
  amountMinor,
  currency,
  onSave,
}: Readonly<ExtrasSheetProps>) {
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  // What nobody had explained is already in its place: it only has to be corrected.
  const [first] = useState(() => explainRest(extras, itemsMinor, amountMinor));
  const [entries, setEntries] = useState<ExtraEntries>(() => {
    const text = (kind: ExtraKind) => (first[kind] ? decimalText(first[kind], currency) : "");
    return {
      discount: text("discount"),
      tip: text("tip"),
      tax: text("tax"),
      other: text("other"),
    };
  });
  const [tried, setTried] = useState(false);
  const read = readExtras(entries, itemsMinor, currency, MAX_AMOUNT_MINOR);
  const wrong = EXTRA_KINDS.find((kind) => read.problems[kind]);

  function describe(kind: ExtraKind): string | undefined {
    const isGuess = first[kind] !== extras[kind];
    if (!isGuess || amountMinor === null) return HELP[kind];
    return `Lo pusimos nosotros para llegar a ${formatMoney(amountMinor, currency)}. Cámbialo si fue otra cosa.`;
  }

  function complain(kind: ExtraKind): string | undefined {
    const problem = tried ? read.problems[kind] : undefined;
    if (problem === "unreadable") return "Ese monto no se entiende. Escríbelo así: 1,250.50";
    if (!problem) return undefined;
    return kind === "discount" ? "El descuento debe ser menor que la cuenta" : TOO_LARGE;
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTried(true);
    if (wrong) form.current?.querySelector<HTMLInputElement>(`[name="${wrong}"]`)?.focus();
    else {
      onSave(read.extras, read.totalMinor);
      onOpenChange(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Además de los artículos"
      footer={
        <div className="flex flex-col gap-3">
          <dl className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line pt-3 text-body tabular-nums">
            <dt className="text-ink-muted">Total del gasto</dt>
            <dd className="font-semibold text-ink">
              {wrong ? "—" : formatMoney(read.totalMinor, currency)}
            </dd>
          </dl>
          <Button block type="submit" form={formId}>
            Guardar
          </Button>
        </div>
      }
    >
      <form ref={form} id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
        <p className="text-body-sm text-ink-muted">
          Los artículos suman {formatMoney(itemsMinor, currency)}. Lo que escribas aquí se reparte
          solo, según lo que pidió cada quien.
        </p>
        {EXTRA_KINDS.map((kind) => (
          <MoneyField
            key={kind}
            name={kind}
            data-autofocus={kind === "discount" ? true : undefined}
            label={EXTRA_NAMES[kind]}
            currency={currency}
            maxLength={16}
            placeholder="0"
            value={entries[kind]}
            onChange={(event) =>
              setEntries((current) => ({ ...current, [kind]: event.target.value }))
            }
            help={describe(kind)}
            error={complain(kind)}
          />
        ))}
      </form>
    </Sheet>
  );
}
