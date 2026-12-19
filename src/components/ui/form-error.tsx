import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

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
