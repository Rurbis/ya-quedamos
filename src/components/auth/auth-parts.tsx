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
