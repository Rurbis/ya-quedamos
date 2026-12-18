"use client";

import { X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Button, IconButton } from "@/components/ui/button";
import { cx } from "@/lib/cx";

type LayerState = { open: boolean; onOpenChange: (open: boolean) => void };

/**
 * Keeps a native <dialog> in step with `open`: showModal() gives the focus trap, Escape and an inert
 * page. Focus goes back to whatever opened it when it closes.
 */
function useModalDialog({ open, onOpenChange }: LayerState): RefObject<HTMLDialogElement | null> {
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

/** A click that lands on the <dialog> itself (not its content) is a click on the backdrop. */
function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target === event.currentTarget) event.currentTarget.close();
}

const DISMISS_DISTANCE = 96;

/** Drag the top of a sheet down to close it, like a native sheet. Touch and pen only need it. */
function useDragToDismiss(ref: RefObject<HTMLDialogElement | null>) {
  const drag = useRef<{ startY: number; distance: number } | null>(null);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "mouse") return;
    drag.current = { startY: event.clientY, distance: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (ref.current) ref.current.style.transition = "none";
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const dialog = ref.current;
    if (!drag.current || !dialog) return;
    drag.current.distance = Math.max(0, event.clientY - drag.current.startY);
    dialog.style.translate = `0 ${drag.current.distance}px`;
  }

  function onPointerEnd() {
    const dialog = ref.current;
    const distance = drag.current?.distance ?? 0;
    drag.current = null;
    if (!dialog) return;
    dialog.style.transition = "";
    if (distance > DISMISS_DISTANCE) {
      dialog.style.translate = "0 100%";
      dialog.close();
    } else {
      dialog.style.translate = "";
    }
  }

  return { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd };
}

type SheetProps = LayerState & {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  /** Actions pinned to the bottom, e.g. a full-width "Guardar". */
  footer?: ReactNode;
};

/** Rises from the bottom on phones and sits centered on wide screens. For forms and pickers. */
export function Sheet({ open, onOpenChange, title, description, children, footer }: SheetProps) {
  const ref = useModalDialog({ open, onOpenChange });
  const drag = useDragToDismiss(ref);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClick={closeOnBackdrop}
      className="yq-layer yq-sheet p-0"
    >
      <div className="flex max-h-[inherit] flex-col">
        <div {...drag} className="touch-none select-none">
          <div
            aria-hidden
            className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong md:hidden"
          />
          <header className="flex items-start gap-2 py-2 pr-2 pl-4">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-2.5">
              <h2 id={titleId} className="text-heading text-ink">
                {title}
              </h2>
              {description ? (
                <p id={descriptionId} className="text-body-sm text-ink-muted">
                  {description}
                </p>
              ) : null}
            </div>
            <IconButton
              label="Cerrar"
              icon={<X aria-hidden />}
              onClick={() => ref.current?.close()}
            />
          </header>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
        {footer ? (
          <div className="border-t border-line px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

type ConfirmDialogProps = LayerState & {
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Destructive actions use the danger button; the safe choice gets the initial focus. */
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
};

/** Asks before an action that cannot be undone. Says what will happen, names the action on the button. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  destructive = false,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  const ref = useModalDialog({ open, onOpenChange });
  const titleId = useId();
  const descriptionId = useId();

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="yq-layer mx-4 w-[calc(100%-2rem)] p-0 sm:mx-auto"
    >
      <div className="flex flex-col gap-2 p-5">
        <h2 id={titleId} className="text-heading text-ink">
          {title}
        </h2>
        <p id={descriptionId} className="text-body text-ink-muted">
          {description}
        </p>
        <div className={cx("mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end")}>
          <Button variant="secondary" autoFocus onClick={() => ref.current?.close()}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? "danger" : "primary"}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
