"use client";

import { Toaster as SonnerToaster } from "sonner";

export { toast } from "sonner";

/**
 * On-screen notices ("Gasto guardado"), in the brand's deep violet on both themes. They sit above the
 * floating bar or the Plan's dock; --yq-toast-bottom in globals.css holds that distance.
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
            "flex w-full items-center gap-3 rounded-md bg-deep px-4 py-3 font-sans text-on-brand shadow-raised [&_svg]:size-5",
          title: "text-body-sm font-semibold",
          description: "text-body-sm opacity-90",
          actionButton:
            "ml-auto min-h-11 shrink-0 rounded-sm px-2 text-label underline underline-offset-4 focus-visible:outline-cream",
          cancelButton: "min-h-11 shrink-0 rounded-sm px-2 text-label",
        },
      }}
    />
  );
}
