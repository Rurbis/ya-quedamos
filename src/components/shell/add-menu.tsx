"use client";

import { Plus } from "lucide-react";
import { useId, useState, type ReactNode, type ToggleEvent } from "react";
import { cx } from "@/lib/cx";

/**
 * The round "+" button and its actions, as MenuItem (Agregar gasto · Escanear ticket). It sits next to
 * the floating bar on phones and at the top of the side rail from 768 px.
 *
 * The menu is a native popover: the browser closes it on Escape or a tap outside, keeps it above the
 * page and puts its items right after the button in the Tab order.
 * https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
 */
export function AddMenu({ children }: Readonly<{ children: ReactNode }>) {
  const menuId = `${useId()}-add-menu`;
  const [open, setOpen] = useState(false);

  return (
    <div className="yq-add fixed z-40 md:top-4 md:left-3.25">
      <button
        type="button"
        popoverTarget={menuId}
        aria-label="Agregar"
        aria-expanded={open}
        aria-controls={menuId}
        className="yq-press flex size-15.5 items-center justify-center rounded-full bg-brand text-on-brand shadow-raised hover:bg-brand-hover"
      >
        <Plus
          aria-hidden
          className={cx(
            "size-7 transition-transform duration-420 ease-spring motion-reduce:transition-none",
            open && "rotate-45",
          )}
        />
      </button>
      <div
        id={menuId}
        popover="auto"
        onToggle={(event: ToggleEvent<HTMLDivElement>) => setOpen(event.newState === "open")}
        className="yq-pop yq-add-menu min-w-60 rounded-lg bg-surface-raised p-2 text-ink shadow-raised"
      >
        <ul className="flex flex-col gap-0.5">{children}</ul>
      </div>
    </div>
  );
}
