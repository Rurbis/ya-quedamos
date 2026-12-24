"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { cx } from "@/lib/cx";

export type ButtonVariant =
  "primary" | "secondary" | "quiet" | "danger" | "onBrand" | "onBrandOutline";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-hover",
  secondary:
    "bg-surface-raised text-ink inset-ring-[1.5px] inset-ring-line-strong hover:bg-brand-tint",
  quiet: "text-brand-ink hover:bg-brand-tint",
  danger: "bg-danger text-on-danger hover:bg-danger/90",
  // On a violet field, as in the celebration or what waits for an answer in a Plan.
  onBrand: "bg-cream text-deep hover:bg-lilac focus-visible:outline-cream",
  onBrandOutline:
    "text-on-brand inset-ring-[1.5px] inset-ring-on-brand/70 hover:bg-on-brand/12 focus-visible:outline-cream",
};

// The small size is still 44 px tall, the touch target from DESIGN.md → Components.
const SIZES = {
  md: "min-h-13 rounded-md px-5 text-body font-semibold max-xs:px-3",
  sm: "min-h-11 rounded-full px-4 text-label",
} as const;

const BASE =
  "yq-press relative inline-flex select-none items-center justify-center " +
  "disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-5.5 [&_svg]:shrink-0";

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  /** "sm" is a 44 px pill for actions inside a card or a notice. */
  size?: keyof typeof SIZES;
  /** Keeps the button's width, shows a spinner and ignores presses until the work ends. */
  loading?: boolean;
  /** Leading icon, e.g. <Plus aria-hidden />. */
  icon?: ReactNode;
  /** Full width, for the main action of a sheet or form. */
  block?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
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
      className={cx(BASE, SIZES[size], VARIANTS[variant], block && "w-full", className)}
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

type ButtonLinkProps = ComponentProps<typeof Link> &
  Pick<ButtonProps, "variant" | "size" | "icon" | "block">;

/** A link that looks like a button, for the main way to another screen. */
export function ButtonLink({
  variant = "primary",
  size = "md",
  icon,
  block = false,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link
      className={cx(BASE, "gap-2", SIZES[size], VARIANTS[variant], block && "w-full", className)}
      {...props}
    >
      {icon}
      {children}
    </Link>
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
        "size-12 rounded-full",
        variant === "plain" ? "text-brand-ink hover:bg-brand-tint" : VARIANTS[variant],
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
      className={cx(BASE, "size-12 rounded-full text-brand-ink hover:bg-brand-tint", className)}
      {...props}
    >
      {icon}
    </Link>
  );
}
