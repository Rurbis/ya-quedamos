import type { Metadata } from "next";
import type { ReactNode } from "react";
import { canBeIndexed, SITE_URL } from "@/lib/site-url";
import "@/styles/landing.css";

const indexed = canBeIndexed(SITE_URL);

export const metadata: Metadata = { robots: { index: indexed, follow: indexed } };

/** The public pages: static, and without anything of the app (SPEC-landing §5). */
export default function SiteLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
