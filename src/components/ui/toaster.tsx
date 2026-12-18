"use client";

import { Toaster as SonnerToaster } from "sonner";

export { toast } from "sonner";

/**
 * On-screen notices ("Gasto guardado"). Inverted colors from the tokens, so they read on any screen
 * and follow the manual theme too. They sit above the bottom bar and the "+" button while those
 * exist (below 768 px); --yq-toast-bottom in globals.css holds that distance.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      containerAriaLabel="Avisos"
      offset={{ bottom: "var(--yq-toast-bottom)" }}
      mobileOffset={{ bottom: "var(--yq-toast-bottom)" }}
      toastOptions={{
        unstyled: true,
        closeButtonAriaLabel: "Cerrar aviso",
        classNames: {
          toast:
            "flex w-full items-center gap-3 rounded-md bg-ink px-4 py-3 text-canvas shadow-raised [&_svg]:size-5",
          title: "text-body-sm font-semibold",
          description: "text-body-sm opacity-90",
          actionButton:
            "ml-auto min-h-11 shrink-0 rounded-sm px-2 text-label underline underline-offset-4",
          cancelButton: "min-h-11 shrink-0 rounded-sm px-2 text-label",
        },
      }}
    />
  );
}
