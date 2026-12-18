"use client";

import { Check, Plus, RotateCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Celebration } from "@/components/ui/celebration";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { MoneyField, SelectField, TextField } from "@/components/ui/field";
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
          <TextField label="Descripción" placeholder="Tacos al pastor" />
          <MoneyField label="Monto" currency="MXN" placeholder="0.00" />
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

/** Replays "¡Ya quedaron!": a new key mounts the celebration again, so its animation runs again. */
export function CelebrationDemo() {
  const [round, setRound] = useState(0);
  return (
    <div className="flex flex-col items-center gap-4">
      <div aria-live="polite" className="w-full">
        <Celebration key={round} />
      </div>
      <Button variant="secondary" onClick={() => setRound((current) => current + 1)}>
        Ver otra vez
      </Button>
    </div>
  );
}
