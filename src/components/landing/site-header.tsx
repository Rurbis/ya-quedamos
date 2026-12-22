import Link from "next/link";
import { LogoMark } from "@/components/brand/logo-mark";
import { APP_NAME, Wordmark } from "@/components/brand/wordmark";
import { ButtonLink } from "@/components/ui/button";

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
      <div className="mx-auto flex min-h-18 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:min-h-24">
        <Link
          href="/"
          aria-label={APP_NAME}
          className="flex min-h-11 items-center gap-2 rounded-sm focus-visible:outline-cream"
        >
          <LogoMark className="size-8" />
          {/* On the narrowest screens, or with very large text, the logo speaks for the name. */}
          <Wordmark className="text-[1.25rem] max-xs:hidden" />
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
        {/* Opens the Plans of whoever already has a session, and asks the rest to sign in. */}
        <ButtonLink
          href="/planes"
          prefetch={false}
          variant="onBrand"
          size="sm"
          className="max-lg:ml-auto"
        >
          Entrar
        </ButtonLink>
      </div>
    </header>
  );
}
