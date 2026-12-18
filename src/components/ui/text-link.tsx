import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** Inline link inside text. Underlined so it never depends on color alone. */
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cx(
        "rounded-sm font-medium text-brand-ink underline decoration-1 underline-offset-4 hover:decoration-2",
        className,
      )}
      {...props}
    />
  );
}
