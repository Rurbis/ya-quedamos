import type { ElementType } from "react";
import { cx } from "@/lib/cx";

export const APP_NAME = "Ya Quedamos";

/** The name in its own lettering. Always "Ya Quedamos", with both capitals (DESIGN.md → Brand). */
export function Wordmark({
  as: Tag = "span",
  className,
}: Readonly<{ as?: ElementType; className?: string }>) {
  return (
    <Tag className={cx("font-wordmark font-bold tracking-[-0.02em]", className)}>{APP_NAME}</Tag>
  );
}
