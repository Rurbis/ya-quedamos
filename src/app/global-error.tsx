"use client";

import { Button } from "@/components/ui/button";
import "./globals.css";

/**
 * When not even the frame of the app could be drawn. It brings its own document, without the fonts or
 * the theme chosen in Ajustes: it follows the one of the device.
 */
export default function GlobalError() {
  return (
    <html lang="es-MX">
      <head>
        <title>Ya Quedamos</title>
      </head>
      <body className="bg-canvas font-sans text-body text-ink antialiased">
        <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
          <h1 className="text-title text-balance text-ink">Algo no salió bien</h1>
          <p className="max-w-xs text-body text-pretty text-ink-muted">
            Fue un error nuestro. Tus cuentas están a salvo: recarga para seguir.
          </p>
          <Button className="mt-2" onClick={() => window.location.reload()}>
            Recargar
          </Button>
        </main>
      </body>
    </html>
  );
}
