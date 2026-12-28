import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { IconLink } from "@/components/ui/button";

type TopBarProps = {
  /** The screen's name, rendered as its h1. Leave it out when the screen has its own heading below. */
  title?: ReactNode;
  /** Where "back" goes and what it is called, e.g. { href: "/planes", label: "Planes" }. */
  back?: { href: string; label: string };
  /** Icon buttons on the right, e.g. the Plan menu. Up to two next to a centered title. */
  actions?: ReactNode;
};

/**
 * Two shapes, and both stick to the top. With `back`, a compact bar: back, the name in the middle and
 * the actions (the name goes under them when there is no room). Without it, a main section: the logo
 * and the actions, and the name as a large title that scrolls with the screen.
 */
export function TopBar({ title, back, actions }: TopBarProps) {
  if (back) {
    return (
      <header className="sticky top-0 z-20 grid grid-cols-[1fr_minmax(0,auto)_1fr] items-center gap-x-2 bg-surface px-2 pt-[env(safe-area-inset-top)] max-xs:grid-cols-2">
        <IconLink
          href={back.href}
          label={`Regresar a ${back.label}`}
          icon={<ChevronLeft aria-hidden />}
          className="my-2 justify-self-start"
        />
        {title ? (
          <h1 className="truncate text-heading font-bold text-brand-ink max-xs:order-last max-xs:col-span-2 max-xs:px-2 max-xs:pb-3 max-xs:whitespace-normal">
            {title}
          </h1>
        ) : (
          <span />
        )}
        <div className="flex items-center justify-self-end">{actions}</div>
      </header>
    );
  }

  return (
    <>
      <header className="yq-main-bar sticky top-0 z-20 bg-canvas px-4 pt-[env(safe-area-inset-top)]">
        <div className="flex min-h-16 items-center justify-between md:min-h-20">
          <LogoMark className="size-8 text-brand-ink" />
          {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
        </div>
      </header>
      {title ? <h1 className="px-4 pt-2 text-display text-balance text-ink">{title}</h1> : null}
    </>
  );
}
