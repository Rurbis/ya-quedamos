import { CloudOff } from "lucide-react";
import type { ReactNode } from "react";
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

/** Nothing here yet: say what goes here and offer the action that fills it. */
export function EmptyState(props: StateProps) {
  return <StateLayout {...props} tone="bg-brand-tint text-brand-ink" />;
}

/** Loading failed: say what happened in plain words and offer to retry. Announced to screen readers. */
export function ErrorState({ icon = <CloudOff aria-hidden />, ...props }: StateProps) {
  return <StateLayout {...props} icon={icon} tone="bg-danger/12 text-danger" role="alert" />;
}

/** Placeholder block while content loads. Fades only, so it respects reduced motion. */
export function Skeleton({
  circle = false,
  className,
}: Readonly<{ circle?: boolean; className?: string }>) {
  return (
    <span
      aria-hidden
      className={cx(
        "block animate-pulse bg-line",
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
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}…</span>
      <ul aria-hidden className="divide-y divide-line border-y border-line bg-surface">
        {Array.from({ length: rows }, (_, index) => (
          <li key={index} className="flex min-h-16 items-center gap-3 px-4 py-3">
            <Skeleton circle className="size-10" />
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
