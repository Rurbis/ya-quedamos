import type { ReactNode } from "react";
import { AppNav } from "./app-nav";

type AppShellProps = {
  children: ReactNode;
  /** Marks a section as current when the URL alone does not say it, e.g. in the design catalog. */
  current?: string;
};

/**
 * Frame of every logged-in screen: skip link, main navigation and the content column, centered at
 * 640 px on wide screens. The bottom padding on phones clears the bottom bar and the "+" button.
 */
export function AppShell({ children, current }: AppShellProps) {
  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface-raised focus:px-4 focus:py-3 focus:text-label focus:text-ink focus:shadow-raised"
      >
        Saltar al contenido
      </a>
      <AppNav current={current} />
      <main
        id="contenido"
        tabIndex={-1}
        className="pb-[calc(9rem+env(safe-area-inset-bottom))] outline-none md:pb-12 md:pl-22"
      >
        <div className="mx-auto w-full max-w-160">{children}</div>
      </main>
    </>
  );
}
