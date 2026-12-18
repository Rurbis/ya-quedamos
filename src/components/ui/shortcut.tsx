import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";

/** A row of up to four round actions, e.g. Escanear, Invitar, Gráficas and Actividad in a Plan. */
export function ShortcutRow({ children }: Readonly<{ children: ReactNode }>) {
  return <ul className="grid grid-cols-2 gap-x-1 gap-y-3 xs:grid-cols-4">{children}</ul>;
}

type ShortcutProps = Omit<ComponentProps<"button">, "children"> & {
  icon: ReactNode;
  label: string;
};

/** One round action with its name under it. */
export function Shortcut({ icon, label, className, ...props }: ShortcutProps) {
  return (
    <li className="flex justify-center">
      <button
        type="button"
        className={cx(
          "yq-press group flex min-w-15 flex-col items-center gap-1.5 rounded-md text-caption text-ink",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden
          className="flex size-15 items-center justify-center rounded-full bg-surface text-brand-ink transition-colors duration-160 group-hover:bg-brand-tint [&_svg]:size-5.5"
        >
          {icon}
        </span>
        {label}
      </button>
    </li>
  );
}
