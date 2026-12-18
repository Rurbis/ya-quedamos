"use client";

import { Check, RotateCw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MoneyField } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/screen-states";
import { formatMoney } from "@/lib/money/format-money";
import { parseMoney } from "@/lib/money/parse-money";

/** Shows what the amount field would store, to check parseMoney by hand. */
export function MoneyFieldDemo({ currency }: Readonly<{ currency: string }>) {
  const [text, setText] = useState("");
  const amountMinor = parseMoney(text, currency);
  const invalid = text.trim() !== "" && amountMinor === null;

  return (
    <div className="flex flex-col gap-2">
      <MoneyField
        label="Monto"
        currency={currency}
        placeholder="0.00"
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={invalid ? "Escribe un monto con hasta dos decimales, por ejemplo 150.50" : undefined}
      />
      <p className="text-body-sm text-ink-muted tabular-nums">
        {invalid
          ? null
          : amountMinor === null
            ? "Escribe un monto para ver cómo se guarda."
            : `Se guarda como ${amountMinor} centavos y se muestra como ${formatMoney(amountMinor, currency)}.`}
      </p>
    </div>
  );
}

export function LoadingButtonDemo() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function save() {
    setSaving(true);
    setSaved(false);
    window.setTimeout(() => {
      setSaving(false);
      setSaved(true);
    }, 1500);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button loading={saving} onClick={save}>
        Guardar gasto
      </Button>
      {saved ? (
        <span className="flex items-center gap-1.5 text-body-sm text-positive">
          <Check aria-hidden className="size-4" />
          Guardado
        </span>
      ) : null}
    </div>
  );
}

/** Error state whose retry button shows the loading state for a moment. */
export function RetryDemo() {
  const [retrying, setRetrying] = useState(false);

  function retry() {
    setRetrying(true);
    window.setTimeout(() => setRetrying(false), 1500);
  }

  return (
    <ErrorState
      title="No pudimos cargar los gastos"
      description="Revisa tu conexión a internet e inténtalo de nuevo."
      action={
        <Button
          variant="secondary"
          icon={<RotateCw aria-hidden />}
          loading={retrying}
          onClick={retry}
        >
          Reintentar
        </Button>
      }
    />
  );
}
