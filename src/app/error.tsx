"use client";

import { useEffect } from "react";
import { Ticket } from "@/components/brand/ticket";
import { Button, ButtonLink } from "@/components/ui/button";
import { isMissingFile, mayReload } from "@/lib/errors/old-version";

function explain(isMissing: boolean) {
  if (!isMissing) {
    return {
      title: "Algo no salió bien",
      description: "Fue un error nuestro. Tus cuentas están a salvo: recarga para seguir.",
    };
  }
  return navigator.onLine
    ? {
        title: "Hay una versión nueva",
        description: "Recarga para usarla. Tus cuentas están a salvo.",
      }
    : {
        title: "No hay conexión",
        description: "En cuanto regrese tu internet, la página se abre sola.",
      };
}

/**
 * A screen that could not be drawn. When its file is gone because there is a new version, or did not
 * arrive because there is no connection, the app reloads by itself.
 * Source: node_modules/next/dist/docs/app/api-reference/file-conventions/error.md
 */
export default function ErrorScreen({ error }: Readonly<{ error: unknown }>) {
  const isMissing = isMissingFile(error);
  const { title, description } = explain(isMissing);

  useEffect(() => {
    if (!isMissing) return;
    const reload = () => {
      if (mayReload()) window.location.reload();
    };
    if (navigator.onLine) reload();
    window.addEventListener("online", reload);
    return () => window.removeEventListener("online", reload);
  }, [isMissing]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <Ticket mood="calm" className="mb-2 h-40" />
      <div role="alert" className="flex flex-col items-center gap-3">
        <h1 className="text-title text-balance text-ink">{title}</h1>
        <p className="max-w-xs text-body text-pretty text-ink-muted">{description}</p>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <Button onClick={() => window.location.reload()}>Recargar</Button>
        <ButtonLink href="/planes" variant="secondary">
          Ir a tus Planes
        </ButtonLink>
      </div>
    </main>
  );
}
