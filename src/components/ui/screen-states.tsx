import { CloudOff } from "lucide-react";
import type { ReactNode } from "react";
import { TicketPanel, type TicketMood } from "@/components/brand/ticket";
import { cx } from "@/lib/cx";

type StateProps = {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** The next step, e.g. a button "Agregar el primer gasto" or "Reintentar". */
  action?: ReactNode;
  className?: string;
};

function StateLayout({
  icon,
  title,
  description,
  action,
  tone,
  className,
  role,
}: StateProps & { tone: string; role?: "alert" }) {
  return (
    <div
      role={role}
      className={cx("flex flex-col items-center gap-3 px-6 py-10 text-center", className)}
    >
      {icon ? (
        <span
          aria-hidden
          className={cx(
            "mb-1 flex size-14 items-center justify-center rounded-full [&_svg]:size-7",
            tone,
          )}
        >
          {icon}
        </span>
      ) : null}
      <p className="text-heading text-balance text-ink">{title}</p>
      {description ? (
        <p className="max-w-xs text-body text-pretty text-ink-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

type EmptyStateProps = StateProps & {
  /** Puts the ticket on its stage on top, for a whole empty screen. Takes the place of the icon. */
  ticket?: TicketMood;
};

/** Nothing here yet: say what goes here and offer the action that fills it. */
export function EmptyState({ ticket, icon, className, ...props }: EmptyStateProps) {
  return (
    <div className={cx("rounded-lg bg-surface p-1.5", className)}>
      {ticket ? <TicketPanel mood={ticket} className="h-44 rounded-[1.4375rem]" /> : null}
      <StateLayout
        {...props}
        icon={ticket ? undefined : icon}
        tone="bg-brand-tint text-brand-ink"
        className={ticket ? "pt-6 pb-7" : undefined}
      />
    </div>
  );
}

/** Loading failed: say what happened in plain words and offer to retry. Announced to screen readers. */
export function ErrorState({ icon = <CloudOff aria-hidden />, ...props }: StateProps) {
  return <StateLayout {...props} icon={icon} tone="bg-danger/12 text-danger" role="alert" />;
}

/** Placeholder block while content loads. */
export function Skeleton({
  circle = false,
  className,
}: Readonly<{ circle?: boolean; className?: string }>) {
  return (
    <span
      aria-hidden
      className={cx(
        "block animate-pulse bg-line motion-reduce:animate-none",
        circle ? "rounded-full" : "rounded-sm",
        className,
      )}
    />
  );
}

/** A list-shaped skeleton that tells screen readers it is loading. */
export function ListSkeleton({
  rows = 4,
  label = "Cargando",
}: Readonly<{ rows?: number; label?: string }>) {
  return (
    <div role="status" aria-live="polite" className="rounded-lg bg-surface px-4 py-1.5">
      <span className="sr-only">{label}…</span>
      <ul aria-hidden className="divide-y divide-line">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} className="flex min-h-16.5 items-center gap-3 py-2.5">
            <Skeleton circle className="size-11" />
            <span className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </span>
            <Skeleton className="h-4 w-16" />
          </li>
        ))}
      </ul>
    </div>
  );
}
