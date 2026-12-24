import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * The main actions of a Plan, always under the thumb. On phones it takes the place of the floating
 * bar (globals.css hides it with :has(.yq-dock)); from 768 px it floats at the end of the column.
 */
export function ActionDock({
  hint,
  children,
}: Readonly<{
  /** A <Hint> that points at one of the actions, over what is on the screen. */
  hint?: ReactNode;
  children: ReactNode;
}>) {
  return (
    <div
      role="group"
      aria-label="Acciones del Plan"
      className={cx(
        "yq-dock fixed inset-x-0 bottom-0 z-30 flex gap-2.5 rounded-t-lg bg-surface-raised px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-dock *:flex-1 max-xs:flex-col max-xs:gap-2",
        "md:sticky md:inset-x-auto md:bottom-4 md:mx-4 md:mt-6 md:rounded-lg md:p-3 md:shadow-raised",
      )}
    >
      {hint ? <div className="absolute inset-x-4 bottom-full pb-3 md:inset-x-3">{hint}</div> : null}
      {children}
    </div>
  );
}
