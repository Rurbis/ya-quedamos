import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { MemberColor } from "@/lib/members/initials";
import { cx } from "@/lib/cx";

/** The card that holds rows: alone, or in sections such as the days of a Plan. */
export function ListCard({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  return <div className={cx("rounded-lg bg-surface px-4 py-1.5", className)}>{children}</div>;
}

/** A group of rows under a heading, e.g. the expenses of one day. Goes inside a ListCard. */
export function ListSection({
  title,
  children,
  className,
}: Readonly<{ title: ReactNode; children: ReactNode; className?: string }>) {
  return (
    <section className={className}>
      <h3 className="pt-3 pb-0.5 text-caption font-semibold text-ink-muted">{title}</h3>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  );
}

type ListRowProps = {
  leading?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  trailing?: ReactNode;
  /** Makes the whole row a link to the detail. */
  href?: string;
  /** False for long lists of links that all lead to the same screen, such as Avisos. */
  prefetch?: boolean;
  /** Makes the whole row a button, e.g. to pick a person in a sheet. */
  onSelect?: () => void;
  /** Just added: the row drops into place and its icon pops. */
  fresh?: boolean;
  /** Shows long texts whole, for rows that do not open anything that repeats them. */
  wrap?: boolean;
  /** Buttons of their own under the row, such as "Recordar": never inside a row that opens. */
  footer?: ReactNode;
};

export function ListRow({
  leading,
  title,
  description,
  trailing,
  href,
  prefetch,
  onSelect,
  fresh = false,
  wrap = false,
  footer,
}: ListRowProps) {
  const fit = wrap ? "wrap-anywhere" : "truncate max-xs:whitespace-normal";
  const content = (
    <>
      {leading ? (
        <span className="yq-enter-icon flex shrink-0 max-xs:hidden">{leading}</span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col max-xs:basis-full">
        <span className={cx("text-body leading-tight font-semibold text-ink", fit)}>{title}</span>
        {description ? (
          <span className={cx("text-caption font-normal text-ink-muted tabular-nums", fit)}>
            {description}
          </span>
        ) : null}
      </span>
      {trailing ? <span className="shrink-0 text-right max-xs:shrink">{trailing}</span> : null}
    </>
  );
  // With no room side by side, the amount goes under the text and the icon, which repeats it, leaves.
  const row =
    "flex min-h-16.5 w-full items-center gap-3 py-2.5 text-left max-xs:flex-wrap max-xs:gap-y-1";
  // The highlight reaches a little past the text so it reads as a shape, not as a stripe.
  const pressable =
    "relative isolate before:absolute before:inset-x-[-0.625rem] before:inset-y-1 before:-z-1 before:rounded-md " +
    "before:transition-colors before:duration-120 hover:before:bg-brand-tint";

  return (
    <li className={fresh ? "yq-enter" : undefined}>
      {href ? (
        <Link href={href} prefetch={prefetch} className={cx(row, pressable)}>
          {content}
        </Link>
      ) : onSelect ? (
        <button type="button" onClick={onSelect} className={cx(row, pressable)}>
          {content}
        </button>
      ) : (
        <div className={row}>{content}</div>
      )}
      {footer ? (
        // Under the text, past the icon; with no room for the icon, from the edge.
        <div className="flex flex-wrap gap-2 pb-3 pl-14 max-xs:pl-0">{footer}</div>
      ) : null}
    </li>
  );
}

/** What a row does, e.g. "Cerrar sesión", in a soft circle. Decorative: the row's text says it. */
export function RowIcon({
  tone = "brand",
  children,
}: Readonly<{ tone?: "brand" | "danger"; children: ReactNode }>) {
  return (
    <span
      aria-hidden
      className={cx(
        "flex size-11 items-center justify-center rounded-full [&_svg]:size-5",
        tone === "danger" ? "bg-danger/12 text-danger" : "bg-brand-tint text-brand-ink",
      )}
    >
      {children}
    </span>
  );
}

/** Category icon in a tinted circle. Decorative: the row's text names the category. */
export function CategoryIcon({ icon, color }: Readonly<{ icon: ReactNode; color: MemberColor }>) {
  const tint = {
    "--tint": `var(--yq-member-${color})`,
    // Yellow is too light to draw on its own tint: its icon takes the warning ink.
    ...(color === "yellow" && { "--tint-ink": "var(--yq-warning)" }),
  } as CSSProperties;

  return (
    <span
      aria-hidden
      style={tint}
      className="yq-tint flex size-11 shrink-0 items-center justify-center rounded-full [&_svg]:size-5.5"
    >
      {icon}
    </span>
  );
}
