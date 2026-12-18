"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-ink",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-brand-tint",
  quiet: "text-brand-ink hover:bg-brand-tint",
  danger: "bg-danger text-on-danger hover:bg-danger/90",
};

// 44 px minimum height (min-h-11) is the touch target from DESIGN.md → Components.
const BASE =
  "relative inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-md text-label " +
  "transition-[background-color,color,transform] duration-120 ease-out active:scale-98 motion-reduce:active:scale-100 " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0";

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  /** Keeps the button's width, shows a spinner and ignores presses until the work ends. */
  loading?: boolean;
  /** Leading icon, e.g. <Plus aria-hidden />. */
  icon?: ReactNode;
  /** Full width, for the main action of a sheet or form. */
  block?: boolean;
};

export function Button({
  variant = "primary",
  loading = false,
  icon,
  block = false,
  type = "button",
  className,
  children,
  onClick,
  ...props
}: ButtonProps) {
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    // aria-disabled instead of disabled keeps keyboard focus on the button while it loads.
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={handleClick}
      className={cx(BASE, "px-4", VARIANTS[variant], block && "w-full", className)}
      {...props}
    >
      <span className={cx("inline-flex items-center gap-2", loading && "opacity-0")}>
        {icon}
        {children}
      </span>
      {loading ? <LoaderCircle aria-hidden className="absolute animate-spin" /> : null}
    </button>
  );
}

type IconButtonProps = Omit<ComponentProps<"button">, "children" | "aria-label"> & {
  /** Spoken name of the action, e.g. "Agregar gasto". Required: the icon alone says nothing. */
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant | "plain";
};

export function IconButton({
  label,
  icon,
  variant = "plain",
  type = "button",
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        BASE,
        "size-11",
        variant === "plain" ? "text-ink hover:bg-brand-tint" : VARIANTS[variant],
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}

type IconLinkProps = Omit<ComponentProps<typeof Link>, "children" | "aria-label"> & {
  /** Spoken name of the destination, e.g. "Regresar a Planes". */
  label: string;
  icon: ReactNode;
};

/** An icon-only link that looks like the plain IconButton, e.g. the back arrow of the top bar. */
export function IconLink({ label, icon, className, ...props }: IconLinkProps) {
  return (
    <Link
      aria-label={label}
      className={cx(BASE, "size-11 text-ink hover:bg-brand-tint", className)}
      {...props}
    >
      {icon}
    </Link>
  );
}
