"use client";

import { ConfirmDialog } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { archivePlan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { usePlan } from "./plan-provider";

/** Asks before putting the Plan away. Only for an admin, with the Plan open. */
export function ArchivePlanDialog({ open, onOpenChange }: Readonly<LayerState>) {
  const { id } = usePlan();
  const task = useTask();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(isOpen) => {
        task.clearError();
        onOpenChange(isOpen);
      }}
      title="¿Archivar este Plan?"
      description="Todos lo podrán ver, pero nadie podrá cambiarlo hasta que un admin lo reabra."
      confirmLabel="Archivar"
      loading={task.busy}
      error={task.error}
      onConfirm={() =>
        void task.run(async () => {
          await archivePlan(createClient(), id);
          await queryCache.refresh();
          onOpenChange(false);
          toast("El Plan quedó archivado");
        })
      }
    />
  );
}
