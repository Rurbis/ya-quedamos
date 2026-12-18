"use client";

import { Plus } from "lucide-react";
import { useId, useState, type MouseEvent, type ReactNode, type ToggleEvent } from "react";
import { cx } from "@/lib/cx";

/**
 * The round "+" button and its two actions (Agregar gasto · Escanear ticket). It floats above the
 * bottom bar on phones and sits at the top of the side rail from 768 px.
 *
 * The menu is a native popover: the browser closes it on Escape or a tap outside, keeps it above the
 * page and puts its items right after the button in the Tab order.
 * https://developer.mozilla.org/en-US/docs/Web/API/Popover_API
 */
export function AddMenu({ children }: Readonly<{ children: ReactNode }>) {
  const menuId = `${useId()}-add-menu`;
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 md:top-4 md:right-auto md:bottom-auto md:left-4">
      <button
        type="button"
        popoverTarget={menuId}
        aria-label="Agregar"
        aria-expanded={open}
        aria-controls={menuId}
        className="flex size-14 items-center justify-center rounded-full bg-brand text-on-brand shadow-raised transition-[background-color,scale] duration-120 ease-out hover:bg-brand-ink active:scale-95 motion-reduce:active:scale-100"
      >
        <Plus
          aria-hidden
          className={cx(
            "size-6 transition-transform duration-200 ease-out motion-reduce:transition-none",
            open && "rotate-45",
          )}
        />
      </button>
      <div
        id={menuId}
        popover="auto"
        onToggle={(event: ToggleEvent<HTMLDivElement>) => setOpen(event.newState === "open")}
        className="yq-pop yq-add-menu min-w-56 rounded-lg border border-line bg-surface-raised p-1.5 text-ink shadow-raised"
      >
        <ul className="flex flex-col gap-0.5">{children}</ul>
      </div>
    </div>
  );
}

type AddMenuItemProps = {
  icon: ReactNode;
  children: ReactNode;
  onSelect: () => void;
};

/** One action of the "+" menu. Choosing it closes the menu first. */
export function AddMenuItem({ icon, children, onSelect }: AddMenuItemProps) {
  function choose(event: MouseEvent<HTMLButtonElement>) {
    event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    onSelect();
  }

  return (
    <li>
      <button
        type="button"
        onClick={choose}
        className="flex min-h-12 w-full items-center gap-3 rounded-md py-1.5 pr-4 pl-2 text-left text-label transition-colors duration-120 ease-out hover:bg-brand-tint"
      >
        <span
          aria-hidden
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-ink [&_svg]:size-5"
        >
          {icon}
        </span>
        {children}
      </button>
    </li>
  );
}
