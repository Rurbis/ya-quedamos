import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** Title of a step. Each step of a screen replaces the previous one, so it is always the h1. */
export function StepHeader({
  title,
  children,
}: Readonly<{ title: ReactNode; children?: ReactNode }>) {
  return (
    <header className="flex flex-col gap-1.5">
      <h1 className="text-title text-balance text-ink">{title}</h1>
      {children ? <p className="text-body text-pretty text-ink-muted">{children}</p> : null}
    </header>
  );
}

/** An error that belongs to no field. Read aloud as soon as it shows up. */
export function FormError({ children }: Readonly<{ children: ReactNode }>) {
  return (
    // Always in the page, so screen readers notice the text; while empty it adds no gap to the form.
    <div role="alert" className="empty:absolute">
      {children ? (
        <p className="flex items-start gap-2 rounded-md bg-danger/10 px-4 py-3 text-body-sm text-ink">
          <CircleAlert aria-hidden className="mt-0.5 size-4.5 shrink-0 text-danger" />
          <span className="min-w-0 wrap-break-word">{children}</span>
        </p>
      ) : null}
    </div>
  );
}
