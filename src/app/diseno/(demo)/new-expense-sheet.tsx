"use client";

import { BedDouble, Car, Coffee, ShoppingCart, Utensils } from "lucide-react";
import { useId, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { AmountEntry, TextField } from "@/components/ui/field";
import { ChipGroup } from "@/components/ui/segmented-control";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import type { MemberColor } from "@/lib/members/initials";
import { formatMoney } from "@/lib/money/format-money";
import { parseMoney } from "@/lib/money/parse-money";
import { CURRENCY, MEMBER_COUNT, type CategoryId, type NewExpense } from "./demo-plan";

export const CATEGORIES: Readonly<
  Record<CategoryId, { label: string; icon: ReactNode; color: MemberColor }>
> = {
  coffee: { label: "Café", icon: <Coffee aria-hidden />, color: "yellow" },
  food: { label: "Comida", icon: <Utensils aria-hidden />, color: "orange" },
  groceries: { label: "Súper", icon: <ShoppingCart aria-hidden />, color: "green" },
  transport: { label: "Transporte", icon: <Car aria-hidden />, color: "blue" },
  lodging: { label: "Hospedaje", icon: <BedDouble aria-hidden />, color: "purple" },
};

const OPTIONS = Object.entries(CATEGORIES).map(([value, { label, icon }]) => ({
  value,
  label,
  icon,
}));

const isCategory = (value: string): value is CategoryId => value in CATEGORIES;

function describeSplit(amountMinor: number | null): string {
  if (!amountMinor) return `Pagaste tú, entre los ${MEMBER_COUNT}`;
  const rest = amountMinor % MEMBER_COUNT;
  const each = formatMoney((amountMinor - rest) / MEMBER_COUNT, CURRENCY);
  return `Pagaste tú, cada quien pone ${rest === 0 ? "" : "cerca de "}${each}`;
}

type NewExpenseSheetProps = LayerState & { onSave: (expense: NewExpense) => void };

export function NewExpenseSheet({ open, onOpenChange, onSave }: NewExpenseSheetProps) {
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CategoryId>("coffee");
  const [tried, setTried] = useState(false);

  const amountMinor = parseMoney(amount, CURRENCY);
  const invalid = !amountMinor && (tried || (amount.trim() !== "" && amountMinor === null));

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!amountMinor) {
      setTried(true);
      amountRef.current?.focus();
      return;
    }
    onSave({ title: title.trim() || CATEGORIES[category].label, category, amountMinor });
    onOpenChange(false);
    setAmount("");
    setTitle("");
    setTried(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Nuevo gasto"
      footer={
        <Button block type="submit" form={formId}>
          Guardar gasto
        </Button>
      }
    >
      <form id={formId} noValidate onSubmit={save} className="flex flex-col gap-5">
        <AmountEntry
          ref={amountRef}
          data-autofocus
          label="Monto del gasto"
          currency={CURRENCY}
          maxLength={12}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          help={invalid ? undefined : describeSplit(amountMinor)}
          error={invalid ? "Escribe cuánto fue, por ejemplo 150.50" : undefined}
        />
        <TextField
          label="¿En qué se fue?"
          placeholder="Café de la mañana"
          autoComplete="off"
          maxLength={40}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <ChipGroup
          legend="Categoría"
          name="category"
          options={OPTIONS}
          value={category}
          onValueChange={(value) => {
            if (isCategory(value)) setCategory(value);
          }}
        />
      </form>
    </Sheet>
  );
}
