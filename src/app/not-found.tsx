import type { Metadata } from "next";
import { Ticket } from "@/components/brand/ticket";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página no encontrada · Ya Quedamos" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <Ticket mood="calm" className="mb-2 h-40" />
      <h1 className="text-title text-balance text-ink">Esta página no existe</h1>
      <p className="max-w-xs text-body text-pretty text-ink-muted">
        Revisa la dirección. Tus Planes están a salvo.
      </p>
      <ButtonLink href="/planes" className="mt-2">
        Ir a tus Planes
      </ButtonLink>
    </main>
  );
}
