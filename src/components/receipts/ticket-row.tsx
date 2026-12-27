"use client";

import { Camera, Sparkles } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import type { ExpenseDraft, NewTicket } from "@/lib/expenses/draft";
import type { Expense } from "@/lib/expenses/expenses";
import type { Plan } from "@/lib/plans/plans";
import { KnownExpenses } from "./known-expense";
import { TicketImage } from "./ticket-image";
import { TicketSheet } from "./ticket-sheet";
import { useTicketPhoto } from "./use-ticket-photo";

const Thumbnail = ({ ticket }: Readonly<{ ticket: NewTicket | string }>) => (
  <span aria-hidden className="flex">
    <TicketImage ticket={ticket} alt="" className="size-11 rounded-sm object-cover object-top" />
  </span>
);

/** The ticket of a saved expense, which opens to see it whole. */
export function SavedTicketRow({ path }: Readonly<{ path: string }>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ListRow
        leading={<Thumbnail ticket={path} />}
        title="Foto del ticket"
        description="Ver completa"
        onSelect={() => setOpen(true)}
      />
      <TicketSheet open={open} onOpenChange={setOpen} ticket={path} />
    </>
  );
}

type TicketRowProps = {
  plan: Plan;
  ticket: ExpenseDraft["ticket"];
  onChange: (ticket: NewTicket | null) => void;
  /** Fills the expense with what the photo says. Left out when it was already read. */
  onRead?: (ticket: NewTicket) => void;
  reading: boolean;
  error: string | null;
  /** The expense that already has this photo: then, reading it takes one more tap. */
  same: Expense | null;
};

/** The photo of the ticket in the form of an expense: add it, see it, change it or take it off. */
export function TicketRow({
  plan,
  ticket,
  onChange,
  onRead,
  reading,
  error,
  same,
}: Readonly<TicketRowProps>) {
  const [open, setOpen] = useState(false);
  const photo = useTicketPhoto((next) => {
    onChange(next);
    setOpen(false);
  });
  const canRead = onRead && ticket !== null && typeof ticket !== "string";

  return (
    <>
      {ticket === null ? (
        <ListRow
          leading={
            <RowIcon>
              <Camera />
            </RowIcon>
          }
          title="Agregar foto del ticket"
          description={photo.preparing ? "Preparando la foto…" : "La ve todo el Plan"}
          onSelect={() => photo.ask()}
        />
      ) : (
        <ListRow
          leading={<Thumbnail ticket={ticket} />}
          title="Foto del ticket"
          description={photo.preparing ? "Preparando la foto…" : "Ver, cambiar o quitar"}
          onSelect={() => setOpen(true)}
        />
      )}
      {canRead || photo.problem || error ? (
        <li className="flex flex-col items-start gap-2.5 py-3">
          <FormError>{photo.problem ?? error}</FormError>
          <div role="status" className="w-full empty:absolute">
            {same ? (
              <div className="rounded-md bg-panel px-4 pt-3 pb-1">
                <p className="text-body-sm font-semibold text-ink">
                  Parece que este ticket ya está en el Plan. Todavía no usamos ningún escaneo.
                </p>
                <KnownExpenses plan={plan} expenses={[same]} />
              </div>
            ) : null}
          </div>
          {canRead ? (
            <Button
              size="sm"
              variant="secondary"
              icon={<Sparkles aria-hidden />}
              loading={reading}
              onClick={() => onRead(ticket)}
            >
              {same ? "Es otro, llenarlo con IA" : "Llenar el gasto con IA"}
            </Button>
          ) : null}
        </li>
      ) : null}
      <li className="contents">
        {photo.input}
        {ticket === null ? null : (
          <TicketSheet
            open={open}
            onOpenChange={setOpen}
            ticket={ticket}
            footer={
              <div className="grid gap-2.5 xs:grid-cols-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setOpen(false);
                    onChange(null);
                  }}
                >
                  Quitar foto
                </Button>
                <Button loading={photo.preparing} onClick={() => photo.ask()}>
                  Cambiar foto
                </Button>
              </div>
            }
          />
        )}
      </li>
    </>
  );
}
