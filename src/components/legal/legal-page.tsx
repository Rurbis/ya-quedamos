import type { ReactNode } from "react";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { LEGAL_CONTACT } from "@/lib/landing/legal-contact";

/** The frame of the privacy notice and the terms: the short version first, then all of it. */
export function LegalPage({
  title,
  updated,
  summary,
  children,
}: Readonly<{
  title: ReactNode;
  updated: string;
  summary: readonly string[];
  children: ReactNode;
}>) {
  return (
    <>
      <SiteHeader />
      <main>
        <div className="yq-torn bg-deep pb-3 text-on-brand">
          <div className="mx-auto max-w-3xl px-4 pt-8 pb-16 sm:px-6 lg:pt-14 lg:pb-24">
            <h1 className="text-headline">{title}</h1>
            <p className="mt-4 text-body">{`Última actualización: ${updated}`}</p>
          </div>
        </div>
        <div className="mx-auto max-w-3xl px-4 pt-12 pb-24 sm:px-6 lg:pt-20 lg:pb-36">
          {LEGAL_CONTACT ? null : (
            <p role="note" className="mb-10 rounded-lg bg-brand-tint p-5 text-body">
              <strong className="font-semibold">Ya Quedamos todavía está en pruebas</strong> y no
              está abierta al público. El correo y el domicilio de contacto se publican aquí antes
              de abrirla.
            </p>
          )}
          <section aria-labelledby="en-corto">
            <h2 id="en-corto" className="text-title">
              En corto
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5 text-lead">
              {summary.map((line) => (
                <li key={line} className="text-pretty">
                  {line}
                </li>
              ))}
            </ul>
          </section>
          <div className="mt-16 flex flex-col gap-12">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** A numberless clause: its name and its paragraphs. */
export function Clause({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section className="flex flex-col gap-3 [&_li]:pl-1 [&_ul]:ml-5 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2">
      <h2 className="text-title text-balance">{title}</h2>
      {children}
    </section>
  );
}
