import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { IconLink } from "@/components/ui/button";
import { cx } from "@/lib/cx";

type TopBarProps = {
  /** The screen's name, rendered as its h1. Leave it out when the screen has its own heading below. */
  title?: ReactNode;
  /** Where "back" goes and what it is called, e.g. { href: "/planes", label: "Planes" }. */
  back?: { href: string; label: string };
  /** Icon buttons on the right, e.g. the Plan menu. */
  actions?: ReactNode;
};

/** Sticks to the top while the screen scrolls. Back on the left, actions on the right. */
export function TopBar({ title, back, actions }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-1 border-b border-line bg-canvas px-2 md:border-b-0 md:px-0 md:pt-4">
      {back ? (
        <IconLink
          href={back.href}
          label={`Regresar a ${back.label}`}
          icon={<ArrowLeft aria-hidden />}
        />
      ) : null}
      <div className={cx("min-w-0 flex-1", !back && "pl-2 md:pl-4")}>
        {title ? <h1 className="truncate text-heading text-ink md:text-title">{title}</h1> : null}
      </div>
      {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
    </header>
  );
}
