"use client";

import { BellOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { InstallApp } from "@/components/install/install-app";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { describeError } from "@/lib/errors/describe-error";
import { fromBase64Url } from "@/lib/push/base64url";
import {
  currentDevice,
  pushSupport,
  registerPushWorker,
  saveDevice,
  turnOffDevice,
  turnOnDevice,
  VAPID_PUBLIC_KEY,
  type PushSupport,
} from "@/lib/push/device";
import { createClient } from "@/lib/supabase/client";

const TITLE = "Avisos en este dispositivo";

/** Why push cannot be turned on here, and what the person can do. */
const UNAVAILABLE: Record<Exclude<PushSupport, "ready">, string> = {
  not_ready: "Todavía no están listos. Mientras, te avisamos aquí en la app.",
  needs_home_screen:
    "En iPhone y iPad solo se activan si abres Ya Quedamos desde su ícono, no en el navegador. Si ya lo tienes en tu pantalla de inicio, ábrelo, entra a Ajustes y actívalos ahí.",
  needs_update:
    "Tu iPhone o iPad necesita iOS 16.4 o más nuevo para recibirlos. Mientras, te avisamos aquí en la app.",
  unsupported:
    "Este navegador no puede recibirlos. Prueba con Chrome, Edge, Firefox o Safari al día.",
  blocked:
    "Bloqueaste las notificaciones de Ya Quedamos en este navegador. Permítelas en la configuración del sitio y vuelve aquí.",
};

type State =
  | { status: "checking" }
  | { status: "unavailable"; why: Exclude<PushSupport, "ready"> }
  | { status: "ready"; subscription: PushSubscription | null; working: boolean };

const support = () => pushSupport({ window, navigator, publicKey: VAPID_PUBLIC_KEY });

/** Whether the subscription was made with the app's key: after a new key, the old one no longer works. */
function madeWithThisKey(subscription: PushSubscription) {
  const key = subscription.options.applicationServerKey;
  if (!key) return true;
  const expected = fromBase64Url(VAPID_PUBLIC_KEY);
  const given = new Uint8Array(key);
  return given.length === expected.length && given.every((byte, index) => byte === expected[index]);
}

/** How this device stands, once the browser answers. */
async function checkDevice(): Promise<{ state: State; worker?: ServiceWorkerRegistration }> {
  const why = support();
  if (why !== "ready") return { state: { status: "unavailable", why } };
  // Registering asks nothing; done now so that the tap only has to subscribe (Safari wants it at once).
  const worker = await registerPushWorker();
  let subscription = await currentDevice();
  if (subscription && !madeWithThisKey(subscription)) {
    await turnOffDevice(createClient(), subscription).catch(() => subscription?.unsubscribe());
    subscription = null;
  }
  // Each visit tells the database again: the browser may have changed its keys.
  if (subscription) void saveDevice(createClient(), subscription).catch(() => undefined);
  return { state: { status: "ready", subscription, working: false }, worker };
}

/** The first row of "Como notificación": turns push on or off in this browser (SPEC-notifications §3). */
export function PushDeviceRow() {
  const [state, setState] = useState<State>({ status: "checking" });
  const registration = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    let isCurrent = true;
    checkDevice()
      .then(({ state: checked, worker }) => {
        registration.current = worker ?? null;
        if (isCurrent) setState(checked);
      })
      .catch(() => {
        if (isCurrent) setState({ status: "unavailable", why: "unsupported" });
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  async function turnOn(worker: ServiceWorkerRegistration) {
    const subscription = await turnOnDevice(createClient(), worker);
    if (subscription) {
      setState({ status: "ready", subscription, working: false });
      toast.success("Listo. Te llegarán aquí.");
      return;
    }
    const why = support();
    if (why !== "ready") return setState({ status: "unavailable", why });
    setState({ status: "ready", subscription: null, working: false });
    toast("Sin permiso no te llegan. Puedes activarlos cuando quieras.");
  }

  async function change(on: boolean) {
    if (state.status !== "ready" || state.working) return;
    const { subscription } = state;
    setState({ ...state, working: true });
    try {
      if (on && registration.current) await turnOn(registration.current);
      else if (!on && subscription) {
        await turnOffDevice(createClient(), subscription);
        setState({ status: "ready", subscription: null, working: false });
        toast("Ya no te llegarán aquí.");
      } else setState({ ...state, working: false });
    } catch (error) {
      toast.error(`${on ? "No se activaron" : "No se apagaron"}. ${describeError(error)}`);
      setState({ ...state, working: false });
    }
  }

  if (state.status === "unavailable") {
    return (
      <div className="flex min-h-11 gap-3 py-2.5">
        {/* With very large text the icon gives its room to the words. */}
        <BellOff aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted max-xs:hidden" />
        <div className="flex min-w-0 flex-col items-start">
          <p className="flex flex-col">
            <span className="text-body text-ink">{TITLE}</span>
            <span className="text-body-sm wrap-anywhere text-ink-muted">
              {UNAVAILABLE[state.why]}
            </span>
          </p>
          {state.why === "needs_home_screen" ? (
            <InstallApp>
              {(start) => (
                <Button variant="quiet" size="sm" className="-ml-4" onClick={start}>
                  Cómo agregar el ícono
                </Button>
              )}
            </InstallApp>
          ) : null}
        </div>
      </div>
    );
  }

  const on = state.status === "ready" && state.subscription !== null;
  return (
    <Switch
      className="py-2.5"
      label={TITLE}
      description={
        state.status === "checking"
          ? "Revisando este dispositivo…"
          : on
            ? "Encendidos en este celular o computadora."
            : "Apagados aquí. Al activarlos, tu navegador te pedirá permiso."
      }
      checked={on}
      disabled={state.status === "checking" || state.working}
      onCheckedChange={(next) => void change(next)}
    />
  );
}
