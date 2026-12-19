import { useId, type ReactNode } from "react";

type SectionProps = {
  title: string;
  description?: ReactNode;
  /** A small button next to the title. */
  action?: ReactNode;
  children: ReactNode;
};

/** A titled part of a screen, such as "Cuenta" in Ajustes. */
export function Section({ title, description, action, children }: Readonly<SectionProps>) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h2 id={id} className="text-title text-ink">
            {title}
          </h2>
          {action}
        </div>
        {description ? <p className="text-body-sm text-ink-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
