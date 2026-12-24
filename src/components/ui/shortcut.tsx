import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** A row of up to four round actions, e.g. Escanear, Invitar, Gráficas and Actividad in a Plan. */
export function ShortcutRow({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <ul className="grid grid-cols-2 gap-x-1 gap-y-3 xs:auto-cols-fr xs:grid-flow-col xs:grid-cols-none">
      {children}
    </ul>
  );
}

type ShortcutProps = {
  icon: ReactNode;
  label: string;
  /** Where it goes, when it opens another screen. */
  href?: string;
  onClick?: () => void;
  /** Filled in violet, while a hint points at it. */
  highlighted?: boolean;
};

/** One round action with its name under it. */
export function Shortcut({
  icon,
  label,
  href,
  onClick,
  highlighted = false,
}: Readonly<ShortcutProps>) {
  const look =
    "yq-press group flex min-w-15 flex-col items-center gap-1.5 rounded-md text-caption text-ink";
  const content = (
    <>
      <span
        aria-hidden
        className={cx(
          "flex size-15 items-center justify-center rounded-full transition-colors duration-160 [&_svg]:size-5.5",
          highlighted
            ? "bg-brand text-on-brand group-hover:bg-brand-hover"
            : "bg-surface text-brand-ink group-hover:bg-brand-tint",
        )}
      >
        {icon}
      </span>
      {label}
    </>
  );
  return (
    <li className="flex justify-center">
      {href ? (
        <Link href={href} className={look}>
          {content}
        </Link>
      ) : (
        <button type="button" onClick={onClick} className={look}>
          {content}
        </button>
      )}
    </li>
  );
}
