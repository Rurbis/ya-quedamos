import type { ComponentProps, ReactNode } from "react";
import { Splash } from "@/components/brand/splash";
import { AppNav } from "./app-nav";

type AppShellProps = Readonly<{
  children: ReactNode;
  /** Takes the place of the navigation, e.g. one that knows how many notices wait. */
  nav?: ReactNode;
}> &
  ComponentProps<typeof AppNav>;

/**
 * Frame of every logged-in screen: the entrance (once per visit), skip link, main navigation and the
 * content column, centered at 640 px on wide screens. The bottom padding on phones clears the floating
 * bar or the Plan's dock, which are taller when their buttons stack.
 */
export function AppShell({ children, nav, ...navProps }: AppShellProps) {
  return (
    <>
      <Splash once />
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface-raised focus:px-4 focus:py-3 focus:text-label focus:text-ink focus:shadow-raised"
      >
        Saltar al contenido
      </a>
      {nav ?? <AppNav {...navProps} />}
      <main
        id="contenido"
        tabIndex={-1}
        className="overflow-x-clip pb-[calc(8.5rem+env(safe-area-inset-bottom))] outline-none max-xs:pb-[calc(12rem+env(safe-area-inset-bottom))] md:pb-12 md:pl-22"
      >
        <div className="mx-auto w-full max-w-160">{children}</div>
      </main>
    </>
  );
}
