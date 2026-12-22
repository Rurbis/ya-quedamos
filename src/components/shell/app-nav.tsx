"use client";

import { Bell, Layers, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { countLabel } from "@/lib/notifications/notifications";

export const NAV_ITEMS = [
  { href: "/planes", label: "Planes", icon: Layers },
  { href: "/notificaciones", label: "Avisos", icon: Bell },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

function isCurrentSection(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

type AppNavProps = {
  /** Marks a section as current when the URL alone does not say it, e.g. in the design catalog. */
  current?: string;
  /** Where "Planes" goes when it is not /planes, e.g. the sample Plans of the design catalog. */
  plansHref?: string;
  /** How many notices wait in Avisos. */
  unread?: number;
};

/**
 * The main navigation: a floating pill on phones and an 88 px side rail from 768 px (DESIGN.md →
 * Layout). One <nav> for both, so screen readers find a single landmark. The current section is marked
 * with aria-current, a bubble that slides to it and bolder text, never by color alone.
 */
export function AppNav({ current, plansHref, unread = 0 }: Readonly<AppNavProps>) {
  const pathname = usePathname();
  const active = current ?? pathname;
  const currentIndex = NAV_ITEMS.findIndex(({ href }) => isCurrentSection(active, href));

  return (
    <nav
      aria-label="Principal"
      className="yq-nav fixed z-30 md:inset-y-0 md:left-0 md:w-22 md:border-r md:border-line md:bg-surface md:px-1.5 md:pt-24"
    >
      <ul
        className={cx(
          "relative grid grid-cols-3 rounded-full bg-surface p-[5px] shadow-raised md:grid-cols-1 md:gap-1 md:rounded-none md:p-0 md:shadow-none",
          currentIndex >= 0 && "yq-nav-list",
        )}
        style={{ "--at": currentIndex } as CSSProperties}
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }, index) => {
          const isCurrent = index === currentIndex;
          const waiting = href === "/notificaciones" && unread > 0 ? unread : 0;
          return (
            <li key={href} className="relative">
              <Link
                href={href === "/planes" && plansHref ? plansHref : href}
                aria-current={isCurrent ? "page" : undefined}
                aria-label={
                  waiting > 0
                    ? `${label}, ${waiting === 1 ? "1 nuevo" : `${waiting} nuevos`}`
                    : undefined
                }
                className={cx(
                  "flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-micro transition-colors duration-200 ease-out max-xs:text-[0.6875rem] md:h-16 md:gap-1 md:rounded-md [&_svg]:size-5.5",
                  isCurrent ? "font-bold text-brand-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                <span className="relative flex">
                  <Icon aria-hidden />
                  {waiting > 0 ? (
                    // The number is drawn, not written: the visible label stays "Avisos", the start of
                    // the link's name, for those who say it to their phone (WCAG 2.5.3).
                    <span
                      aria-hidden
                      data-count={countLabel(waiting)}
                      className="yq-pop-in absolute -top-1.5 left-3 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[0.6875rem] leading-none font-bold text-on-danger tabular-nums ring-2 ring-surface before:content-[attr(data-count)]"
                    />
                  ) : null}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
