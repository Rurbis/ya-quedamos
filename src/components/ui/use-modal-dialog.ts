import { useEffect, useRef, type RefObject } from "react";

export type LayerState = { open: boolean; onOpenChange: (open: boolean) => void };

/**
 * Keeps a native <dialog> in step with `open`: showModal() gives the focus trap, Escape and an inert
 * page. Focus starts in the [data-autofocus] element, if any, and goes back to the opener at the end.
 */
export function useModalDialog({
  open,
  onOpenChange,
}: LayerState): RefObject<HTMLDialogElement | null> {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.style.translate = "";
      dialog.showModal();
      // Without preventScroll the browser would jump to a sheet that is still sliding in.
      dialog.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    // Fires for Escape, the close button and dialog.close(): one place to report it and restore focus.
    function onClose() {
      opener.current?.focus();
      onOpenChange(false);
    }
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, [onOpenChange]);

  return ref;
}
