import type { ReactNode } from "react";
import "@/styles/landing.css";

/** The public pages: static, and without anything of the app (SPEC-landing §5). */
export default function SiteLayout({ children }: Readonly<{ children: ReactNode }>) {
  return children;
}
