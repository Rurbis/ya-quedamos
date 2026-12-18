import type { CSSProperties } from "react";

/** How much of something is done. Decorative: put the same fact in words next to it. */
export function Progress({ value, total }: Readonly<{ value: number; total: number }>) {
  const ratio = total > 0 ? Math.min(Math.max(value / total, 0), 1) : 0;
  return (
    <span aria-hidden className="block h-1.5 w-full overflow-hidden rounded-full bg-brand-tint">
      <span
        className="yq-progress block h-full rounded-full bg-brand-ink"
        style={{ "--value": ratio } as CSSProperties}
      />
    </span>
  );
}
