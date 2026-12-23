"use client";

import { useAccount } from "@/components/auth/account-provider";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { useTask } from "@/components/ui/use-task";

/** Asks whether to sign out here or everywhere. Opens from Ajustes and from the menu of the photo. */
export function SignOutSheet({
  open,
  onOpenChange,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void }>) {
  const { signOut } = useAccount();
  const here = useTask();
  const everywhere = useTask();

  const leave = (task: typeof here, scope: "local" | "global") => {
    if (here.busy || everywhere.busy) return;
    void task.run(async () => {
      await signOut(scope);
      return "leaving";
    });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Cerrar sesión"
      description="Tus datos se quedan guardados en tu cuenta."
    >
      <div className="flex flex-col gap-2.5">
        <FormError>{here.error ?? everywhere.error}</FormError>
        <Button block loading={here.busy} onClick={() => leave(here, "local")}>
          En este dispositivo
        </Button>
        <Button
          block
          variant="secondary"
          loading={everywhere.busy}
          onClick={() => leave(everywhere, "global")}
        >
          En todos mis dispositivos
        </Button>
      </div>
    </Sheet>
  );
}
