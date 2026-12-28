import { countLabel } from "@/lib/notifications/notifications";

/**
 * How many things wait, over the corner of an icon. The number is drawn, not written: whatever holds it
 * says it in its accessible name, which starts with the label that shows (WCAG 2.5.3).
 */
export function CountBadge({ count }: Readonly<{ count: number }>) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      data-count={countLabel(count)}
      className="yq-pop-in absolute -top-1.5 left-3 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[0.6875rem] leading-none font-bold text-on-danger tabular-nums ring-2 ring-surface before:content-[attr(data-count)]"
    />
  );
}
