import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

const ROW =
  "group flex min-h-14 w-full items-center gap-3 rounded-[1.25rem] py-1.5 pr-4 pl-2 text-left " +
  "text-body font-semibold transition-colors duration-120 ease-out hover:bg-brand-tint";

const close = (event: MouseEvent<HTMLElement>) =>
  event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();

function RowContent({ icon, children }: Readonly<{ icon: ReactNode; children: ReactNode }>) {
  return (
    <>
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand-ink transition-colors duration-120 group-hover:bg-surface [&_svg]:size-5"
      >
        {icon}
      </span>
      {children}
    </>
  );
}

type MenuItemProps = {
  icon: ReactNode;
  children: ReactNode;
  onSelect: () => void;
};

/** One action of a menu. Choosing it closes the menu first. */
export function MenuItem({ icon, children, onSelect }: MenuItemProps) {
  return (
    <li>
      <button
        type="button"
        onClick={(event) => {
          close(event);
          onSelect();
        }}
        className={ROW}
      >
        <RowContent icon={icon}>{children}</RowContent>
      </button>
    </li>
  );
}

/** The way to another screen from a menu. */
export function MenuLink({
  icon,
  children,
  href,
}: Readonly<{ icon: ReactNode; children: ReactNode; href: string }>) {
  return (
    <li>
      <Link href={href} onClick={close} className={ROW}>
        <RowContent icon={icon}>{children}</RowContent>
      </Link>
    </li>
  );
}
