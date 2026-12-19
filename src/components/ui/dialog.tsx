"use client";

import { X } from "lucide-react";
import {
  useId,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Button, IconButton } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { useModalDialog, type LayerState } from "@/components/ui/use-modal-dialog";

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
  /** Only to read: with nothing to press inside, the keyboard needs the content itself to scroll it. */
  readOnly?: boolean;
};

/**
 * Rises from the bottom on phones and sits centered on wide screens. For forms and pickers.
 * What is inside is made the first time it opens, and stays so the sheet can leave with it.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  readOnly = false,
}: SheetProps) {
  const ref = useModalDialog({ open, onOpenChange });
  const drag = useDragToDismiss(ref);
  const titleId = useId();
  const descriptionId = useId();
  const [wasOpened, setWasOpened] = useState(open);
  if (open && !wasOpened) setWasOpened(true);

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
            className="mx-auto mt-2 h-1 w-11 rounded-full bg-line-strong opacity-55 md:hidden"
          />
          <header className="flex items-start gap-2 pt-2 pr-2 pb-2.5 pl-5">
            <div className="flex min-w-0 flex-1 flex-col gap-1 pt-3">
              <h2 id={titleId} className="text-title text-ink">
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
        <div
          {...(readOnly ? { role: "group", "aria-labelledby": titleId, tabIndex: 0 } : {})}
          className="flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5 [--chip-bleed:1.25rem]"
        >
          {wasOpened ? children : null}
        </div>
        {footer && wasOpened ? (
          <div className="px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{footer}</div>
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
  /** Why it could not be done. */
  error?: ReactNode;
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
  error,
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
      <div className="flex flex-col gap-2 p-6">
        <h2 id={titleId} className="text-title text-ink">
          {title}
        </h2>
        <p id={descriptionId} className="text-body text-ink-muted">
          {description}
        </p>
        <FormError>{error}</FormError>
        <div className="mt-4 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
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
