import Link from "next/link";
import type { ReactNode } from "react";
import type { MemberColor } from "@/lib/members/initials";
import { cx } from "@/lib/cx";

/** A group of rows under a heading, e.g. the expenses of one day. The heading sticks while scrolling. */
export function ListSection({
  title,
  children,
  className,
}: Readonly<{ title: ReactNode; children: ReactNode; className?: string }>) {
  return (
    <section className={className}>
      <h3 className="sticky top-0 z-10 bg-canvas px-4 pt-4 pb-2 text-caption text-ink-muted">
        {title}
      </h3>
      <ul className="divide-y divide-line border-y border-line bg-surface">{children}</ul>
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
  /** Just added: the row slides in and its background fades from the brand tint. */
  fresh?: boolean;
};

export function ListRow({
  leading,
  title,
  description,
  trailing,
  href,
  fresh = false,
}: ListRowProps) {
  const content = (
    <>
      {leading}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body text-ink">{title}</span>
        {description ? (
          <span className="truncate text-body-sm text-ink-muted">{description}</span>
        ) : null}
      </span>
      {trailing ? <span className="shrink-0 text-right">{trailing}</span> : null}
    </>
  );
  const row = "flex min-h-16 items-center gap-3 px-4 py-3";

  return (
    <li className={fresh ? "yq-enter" : undefined}>
      {href ? (
        <Link
          href={href}
          className={cx(
            row,
            "transition-colors duration-120 ease-out hover:bg-brand-tint/60 active:bg-brand-tint",
          )}
        >
          {content}
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}

const TINTS: Record<MemberColor, string> = {
  orange: "bg-member-orange/15 text-member-orange",
  green: "bg-member-green/15 text-member-green",
  pink: "bg-member-pink/15 text-member-pink",
  blue: "bg-member-blue/15 text-member-blue",
  yellow: "bg-member-yellow/20 text-on-member-yellow",
  purple: "bg-member-purple/15 text-member-purple",
};

/** Category icon in a tinted circle. Decorative: the row's text names the category. */
export function CategoryIcon({ icon, color }: Readonly<{ icon: ReactNode; color: MemberColor }>) {
  return (
    <span
      aria-hidden
      className={cx(
        "flex size-10 shrink-0 items-center justify-center rounded-full [&_svg]:size-5",
        TINTS[color],
      )}
    >
      {icon}
    </span>
  );
}
