import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { HOME_PATH } from "@/lib/auth/return-path";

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

/** How a link that somebody opened ends, and where to go next. */
export function Outcome({
  title,
  children,
  action,
}: Readonly<{ title: string; children: ReactNode; action?: ReactNode }>) {
  return (
    <div className="flex flex-col gap-5">
      <StepHeader title={title}>{children}</StepHeader>
      {action ?? (
        <ButtonLink href={HOME_PATH} block>
          Ir a tus Planes
        </ButtonLink>
      )}
    </div>
  );
}
