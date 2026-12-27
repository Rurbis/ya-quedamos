import type { ReactNode } from "react";
import { Sheet } from "@/components/ui/dialog";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import type { NewTicket } from "@/lib/expenses/draft";
import { TicketImage } from "./ticket-image";

/** The whole photo, to compare it with what was written down. */
export function TicketSheet({
  ticket,
  footer,
  ...layer
}: LayerState & { ticket: NewTicket | string; footer?: ReactNode }) {
  return (
    <Sheet {...layer} title="Foto del ticket" footer={footer} readOnly>
      <TicketImage
        ticket={ticket}
        alt="El ticket de este gasto"
        className="mx-auto h-auto min-h-60 w-full max-w-120 rounded-md"
      />
    </Sheet>
  );
}
