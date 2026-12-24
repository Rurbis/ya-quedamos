"use client";

import { Check, HandCoins, PartyPopper, Play, Plus, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Splash } from "@/components/brand/splash";
import { SummaryCard } from "@/components/plan/summary-card";
import { RollingAmount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { Celebration } from "@/components/ui/celebration";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { Hint } from "@/components/ui/hint";
import { AmountEntry, MoneyField, SelectField, TextField } from "@/components/ui/field";
import { Pill } from "@/components/ui/pill";
import { ErrorState } from "@/components/ui/screen-states";
import { toast } from "@/components/ui/toaster";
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

export function SheetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<Plus aria-hidden />} onClick={() => setOpen(true)}>
        Agregar gasto
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Nuevo gasto"
        description="Se divide entre los miembros que elijas."
        footer={
          <Button block onClick={() => setOpen(false)}>
            Guardar gasto
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <AmountEntry
            data-autofocus
            label="Monto del gasto"
            currency="MXN"
            help="Pagaste tú, entre los 6"
          />
          <TextField label="Descripción" placeholder="Tacos al pastor" />
          <SelectField label="Pagó" defaultValue="me">
            <option value="me">Tú</option>
            <option value="ana">Ana García</option>
            <option value="luis">Luis Pérez</option>
          </SelectField>
        </div>
      </Sheet>
    </>
  );
}

export function ConfirmDemo() {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function remove() {
    setDeleting(true);
    window.setTimeout(() => {
      setDeleting(false);
      setOpen(false);
      toast("Gasto eliminado");
    }, 1000);
  }

  return (
    <>
      <Button variant="danger" icon={<Trash2 aria-hidden />} onClick={() => setOpen(true)}>
        Eliminar gasto
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="¿Eliminar este gasto?"
        description="Se quitará de los saldos de todos los miembros. No se puede deshacer."
        confirmLabel="Eliminar gasto"
        destructive
        loading={deleting}
        onConfirm={remove}
      />
    </>
  );
}

export function ToastDemo() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        variant="secondary"
        onClick={() =>
          toast("Gasto guardado", {
            description: "Tacos al pastor · $480.00",
            action: { label: "Deshacer", onClick: () => toast("Se deshizo el gasto") },
          })
        }
      >
        Mostrar aviso
      </Button>
      <Button
        variant="secondary"
        onClick={() =>
          toast("No se pudo guardar", { description: "Revisa tu conexión e inténtalo de nuevo." })
        }
      >
        Mostrar error
      </Button>
    </div>
  );
}

const ROLLING = [125_000, 77_000, 1_234_567, 0] as const;

/** Each press changes the amount, so the digits roll to their new place. */
export function RollingAmountDemo() {
  const [index, setIndex] = useState(0);
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="@container flex min-w-[min(100%,15rem)] flex-1 flex-col gap-1">
        <span className="text-body-sm text-ink-muted">Te deben</span>
        <RollingAmount amountMinor={ROLLING[index] ?? 0} currency="MXN" />
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => setIndex((current) => (current + 1) % ROLLING.length)}
      >
        Cambiar monto
      </Button>
    </div>
  );
}

/** The main card, and the app's entrance that shrinks into it. */
export function EntranceDemo() {
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <SummaryCard
        amountMinor={125_000}
        currency="MXN"
        note={
          <Pill tone="onBrand" icon={<HandCoins />}>
            Debes {formatMoney(64_000, "MXN")} en Depa
          </Pill>
        }
      />
      <Button variant="secondary" icon={<Play aria-hidden />} onClick={() => setPlaying(true)}>
        Ver la entrada
      </Button>
      {playing ? <Splash onDone={() => setPlaying(false)} /> : null}
    </>
  );
}

export function CelebrationDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<PartyPopper aria-hidden />} onClick={() => setOpen(true)}>
        Ver ¡Ya quedaron!
      </Button>
      <Celebration
        open={open}
        onOpenChange={setOpen}
        description="4 gastos, $5,460.00 entre 6 amigos. Nadie le debe nada a nadie."
        note="¿Falta algo? El Plan está en Ya quedaron, dentro de Planes."
      />
    </>
  );
}

export function HintDemo() {
  const [open, setOpen] = useState(true);
  return open ? (
    <Hint at={3 / 8} atNarrow={3 / 4} onClose={() => setOpen(false)}>
      Invita aquí a los demás
    </Hint>
  ) : null;
}
