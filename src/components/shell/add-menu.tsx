"use client";

import { Plus } from "lucide-react";
import { useId, useState, type MouseEvent, type ReactNode, type ToggleEvent } from "react";
import { cx } from "@/lib/cx";

/**
 * The round "+" button and its two actions (Agregar gasto · Escanear ticket). It sits next to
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
    <div className="yq-add fixed right-(--yq-edge) bottom-(--yq-bottom) z-40 md:top-4 md:right-auto md:bottom-auto md:left-3.25">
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
        className="group flex min-h-14 w-full items-center gap-3 rounded-[1.25rem] py-1.5 pr-4 pl-2 text-left text-body font-semibold transition-colors duration-120 ease-out hover:bg-brand-tint"
      >
        <span
          aria-hidden
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-ink transition-colors duration-120 group-hover:bg-surface [&_svg]:size-5"
        >
          {icon}
        </span>
        {children}
      </button>
    </li>
  );
}
