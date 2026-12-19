import { useEffect, useRef, type RefObject } from "react";

export type LayerState = { open: boolean; onOpenChange: (open: boolean) => void };

/** The last button or link that was pressed. Kept from the start: the first tap may come very early. */
let pressed: HTMLElement | null = null;

if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    ({ target }) => {
      if (target instanceof Element) pressed = target.closest<HTMLElement>("button, a[href]");
    },
    { capture: true },
  );
}

/**
 * What gets the focus back when a layer closes. Safari does not focus a button when it is tapped: the
 * focus stays in the page or goes to a container, so then the opener is the button that was pressed.
 * An item of a menu that has just closed cannot take the focus; the button of the menu does.
 * https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button#clicking_and_focus
 */
function findOpener(): HTMLElement | null {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!pressed?.isConnected || (active && !active.contains(pressed))) return active;
  const menu = pressed.closest("[popover]");
  return menu
    ? document.querySelector<HTMLElement>(`[popovertarget="${CSS.escape(menu.id)}"]`)
    : pressed;
}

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
      opener.current = findOpener();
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
