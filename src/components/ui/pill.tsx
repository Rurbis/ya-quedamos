import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

const TONES = {
  default: "border-line-strong font-medium text-ink",
  brand: "border-brand-ink font-semibold text-brand-ink",
  /** Over the main card's gradient. */
  onBrand: "border-on-brand/60 bg-deep/55 font-medium text-on-brand",
} as const;

/** A short fact in an outlined capsule: a Plan's name, "Faltan 2 pagos". Not a button. */
export function Pill({
  icon,
  tone = "default",
  className,
  children,
}: Readonly<{
  icon?: ReactNode;
  tone?: keyof typeof TONES;
  className?: string;
  children: ReactNode;
}>) {
  return (
    <span
      className={cx(
        "inline-flex min-h-9 max-w-full items-center gap-2 rounded-md border-[1.5px] px-3.5 py-1 text-left text-body-sm leading-tight max-xs:gap-1.5 max-xs:px-2.5 [&_svg]:size-4.5",
        TONES[tone],
        className,
      )}
    >
      {icon ? (
        <span aria-hidden className="shrink-0">
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 wrap-break-word">{children}</span>
    </span>
  );
}
