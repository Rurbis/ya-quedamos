"use client";

import { Share, SquareCheck, SquarePlus, type LucideIcon } from "lucide-react";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { INSTALL_CHANGE, installWay, openInstallDialog } from "@/lib/install/install";

function subscribe(listener: () => void) {
  window.addEventListener(INSTALL_CHANGE, listener);
  return () => window.removeEventListener(INSTALL_CHANGE, listener);
}

/** Apple's own words in Mexico: https://support.apple.com/es-mx/guide/iphone/iphea86e5236/ios */
const STEPS: readonly { icon: LucideIcon; name: string; text: string }[] = [
  {
    icon: Share,
    name: "Toca Compartir",
    text: "Está en la barra del navegador. Si no lo ves, búscalo en el menú de la página.",
  },
  {
    icon: SquarePlus,
    name: "Elige «Agregar a Inicio»",
    text: "Desliza las opciones hacia arriba si no aparece.",
  },
  {
    icon: SquareCheck,
    name: "Toca «Agregar»",
    text: "Deja activado «Abrir como app web». La primera vez entras de nuevo con tu cuenta.",
  },
];

/**
 * A way to put the app on the home screen: the browser's dialog, or the steps on iPhone. It shows
 * nothing where the app is already installed or cannot be.
 */
export function InstallApp({ children }: Readonly<{ children: (start: () => void) => ReactNode }>) {
  const way = useSyncExternalStore(
    subscribe,
    () => installWay(window),
    () => "none" as const,
  );
  const [explaining, setExplaining] = useState(false);
  if (way === "none") return null;

  return (
    <>
      {children(() => {
        if (way === "steps") setExplaining(true);
        else void openInstallDialog();
      })}
      <Sheet
        open={explaining}
        onOpenChange={() => setExplaining(false)}
        title="Instala la app"
        description="Ábrela desde tu pantalla de inicio, a pantalla completa y con notificaciones."
      >
        <ol className="flex flex-col gap-5">
          {STEPS.map(({ icon: Icon, name, text }) => (
            <li key={name} className="flex items-start gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-tint text-brand-ink">
                <Icon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-heading">{name}</span>
                <span className="block text-body-sm text-pretty text-ink-muted">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-body-sm text-pretty text-ink-muted">
          ¿Ya tienes el ícono y se abre dentro del navegador? Bórralo y agrégalo otra vez con estos
          pasos.
        </p>
        <Button block className="mt-7" onClick={() => setExplaining(false)}>
          Entendido
        </Button>
      </Sheet>
    </>
  );
}
