import { ConfirmDialog } from "@/components/ui/dialog";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import type { UnsavedTicket } from "@/lib/receipts/unsaved-tickets";

const wasRead = ({ read, form }: UnsavedTicket) => Boolean(read ?? form?.hints);

/** Warns before losing a ticket that was not saved: the reading it took does not come back. */
export function DiscardTicket({
  ticket,
  confirmLabel,
  onConfirm,
  ...layer
}: LayerState & { ticket: UnsavedTicket; confirmLabel: string; onConfirm: () => void }) {
  return (
    <ConfirmDialog
      {...layer}
      title="¿Descartar el borrador?"
      description={
        wasRead(ticket)
          ? "Se pierden la foto y lo que ya habías revisado. El escaneo de ese ticket ya se usó y no se recupera."
          : "Se pierden la foto y lo que ya habías escrito."
      }
      confirmLabel={confirmLabel}
      cancelLabel="Conservarlo"
      destructive
      onConfirm={onConfirm}
    />
  );
}
