"use client";

import { Bell, LayoutList, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";

export const NAV_ITEMS = [
  { href: "/planes", label: "Planes", icon: LayoutList },
  { href: "/notificaciones", label: "Avisos", icon: Bell },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
] as const;

function isCurrentSection(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The main navigation: a bottom bar on phones and an 88 px side rail from 768 px (DESIGN.md → Layout).
 * One <nav> for both, so screen readers find a single landmark. The current section is marked with
 * aria-current, a tinted pill and bolder text, never by color alone.
 */
export function AppNav({ current }: Readonly<{ current?: string }>) {
  const pathname = usePathname();
  const active = current ?? pathname;

  return (
    <nav
      aria-label="Principal"
      className={cx(
        "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]",
        "md:inset-y-0 md:right-auto md:w-22 md:border-t-0 md:border-r md:pt-24 md:pb-4",
      )}
    >
      <ul className="mx-auto flex max-w-md md:max-w-none md:flex-col md:gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isCurrent = isCurrentSection(active, href);
          return (
            <li key={href} className="flex-1 md:flex-none">
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={cx(
                  "group flex min-h-16 flex-col items-center justify-center gap-1 text-caption transition-colors duration-120 ease-out",
                  isCurrent ? "font-semibold text-brand-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                <span
                  className={cx(
                    "flex h-8 w-14 items-center justify-center rounded-full transition-colors duration-200 ease-out [&_svg]:size-5",
                    isCurrent ? "bg-brand-tint" : "group-hover:bg-brand-tint/60",
                  )}
                >
                  <Icon aria-hidden />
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
