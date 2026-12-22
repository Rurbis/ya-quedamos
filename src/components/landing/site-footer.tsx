import Link from "next/link";
import { APP_NAME } from "@/components/brand/wordmark";
import { OWNER, SOURCE_URL } from "@/lib/landing/site";

const LINKS = [
  { href: "/privacidad", label: "Aviso de privacidad" },
  { href: "/terminos", label: "Términos" },
  { href: SOURCE_URL, label: "Código en GitHub" },
] as const;

/** The end of the public pages: the name from edge to edge. */
export function SiteFooter() {
  return (
    <footer className="overflow-hidden bg-deep text-on-brand">
      <div className="mx-auto max-w-7xl px-4 pt-16 pb-8 sm:px-6 lg:pt-24">
        <div className="@container">
          {/* The pixel less is for the browsers that round the width of each letter, as on Linux. */}
          <p
            aria-hidden
            className="font-wordmark text-[length:calc(15.8cqw-1px)] leading-none font-bold tracking-[-0.045em] whitespace-nowrap"
          >
            {APP_NAME}
          </p>
        </div>
        <div className="mt-10 flex flex-col gap-x-8 gap-y-6 lg:mt-14 lg:flex-row lg:items-center">
          <nav aria-label="Legales y código" className="flex flex-wrap gap-x-7 gap-y-1">
            {LINKS.map(({ href, label }) => (
              <Link
                key={href}
                href={href}
                className="flex min-h-11 items-center rounded-sm underline decoration-1 underline-offset-4 hover:decoration-2 focus-visible:outline-cream"
              >
                {label}
              </Link>
            ))}
          </nav>
          <p className="text-body-sm lg:ml-auto">
            {`© 2026 ${OWNER}. Todos los derechos reservados.`}
          </p>
        </div>
      </div>
    </footer>
  );
}
