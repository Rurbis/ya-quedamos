import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";
import { APP_NAME, Wordmark } from "@/components/brand/wordmark";
import { ButtonLink } from "@/components/ui/button";
import { SIGN_UP_PATH } from "@/lib/auth/entry-path";

const LINKS = [
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#funciones", label: "Funciones" },
  { href: "/#lo-que-cuidamos", label: "Lo que cuidamos" },
  { href: "/#preguntas", label: "Preguntas" },
] as const;

/** The top of the public pages, always on a violet field. */
export function SiteHeader() {
  return (
    <header className="bg-deep text-on-brand">
      <div className="mx-auto flex min-h-18 max-w-7xl items-center gap-2 px-4 max-xs:flex-wrap max-xs:py-3 sm:gap-3 sm:px-6 lg:min-h-24">
        <Link
          href="/"
          aria-label={APP_NAME}
          className="flex min-h-11 items-center gap-2 rounded-sm focus-visible:outline-cream"
        >
          <LogoMark className="size-8" />
          {/* On the narrowest screens, or with larger text, the logo speaks for the name. */}
          <Wordmark className="text-[min(1.25rem,4.5vw)] whitespace-nowrap max-[22.5rem]:hidden" />
        </Link>
        <nav aria-label="Secciones" className="ml-auto hidden gap-1 lg:flex">
          {LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-11 items-center rounded-full px-3 text-label hover:bg-brand focus-visible:outline-cream"
            >
              {label}
            </Link>
          ))}
        </nav>
        {/* With very large text "Crear cuenta" goes to a line of its own. */}
        <div className="flex shrink-0 items-center gap-1 max-lg:ml-auto max-xs:contents">
          {/* Both open the Plans of whoever already has a session. */}
          <Link
            href="/planes"
            prefetch={false}
            className="flex min-h-11 items-center rounded-full px-2.5 text-label hover:bg-brand focus-visible:outline-cream max-xs:ml-auto sm:px-4"
          >
            Entrar
          </Link>
          <ButtonLink
            href={SIGN_UP_PATH}
            prefetch={false}
            variant="onBrand"
            size="sm"
            className="max-sm:px-3 max-xs:w-full"
          >
            Crear cuenta
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
