"use client";

import { Camera, ImageUp } from "lucide-react";
import { useEffect, useState } from "react";
import { TicketPanel } from "@/components/brand/ticket";
import { useQuery } from "@/components/data/use-query";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import type { NewTicket } from "@/lib/expenses/draft";
import type { Plan } from "@/lib/plans/plans";
import type { ReadExpense } from "@/lib/receipts/review";
import { loadMyScans, type MyScans } from "@/lib/receipts/tickets";
import { createClient } from "@/lib/supabase/client";
import { TicketImage } from "./ticket-image";
import { useTicketPhoto } from "./use-ticket-photo";
import { useTicketScan } from "./use-ticket-scan";

/** What a new expense starts from: the photo, and what the AI read in it if it could. */
export type ExpenseStart = Readonly<{ ticket: NewTicket; read?: ReadExpense }>;

const SCANS = { key: "my-scans", load: () => loadMyScans(createClient()) };

/** Why nothing can be read right now, or null. */
function whyNot(scans: MyScans | undefined): string | null {
  if (!scans) return null;
  if (scans.refusal) return describeError(new Error(scans.refusal));
  return scans.remaining === 0 ? describeError(new Error("scan_limit_reached")) : null;
}

const describeRemaining = ({ remaining, monthly }: MyScans) =>
  remaining === 1
    ? "Te queda 1 ticket este mes."
    : `Te quedan ${remaining} de ${monthly} tickets este mes.`;

/** After this long, somebody could think that it is stuck. */
const SLOW_MS = 10_000;

function Progress() {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  return isSlow ? "Sigue leyendo, un momento más…" : "Leyendo el ticket…";
}

/** Where the photo goes while the AI reads it, and where it stays if it cannot. */
function Reading({ ticket, isReading }: Readonly<{ ticket: NewTicket; isReading: boolean }>) {
  return (
    <div className="flex flex-col gap-4">
      <div className="relative mx-auto overflow-hidden rounded-md bg-panel">
        <TicketImage
          ticket={ticket}
          alt="La foto de tu ticket"
          className="block h-[42dvh] w-auto max-w-full object-contain"
        />
        {isReading ? <span aria-hidden className="yq-scan" /> : null}
      </div>
      <p role="status" className="min-h-6 text-center text-heading text-ink">
        {isReading ? <Progress /> : null}
      </p>
    </div>
  );
}

/**
 * Takes the photo of a ticket and has it read. Nothing is saved here: it ends in the form of a new
 * expense, which somebody has to check.
 */
export function ScanSheet({
  open,
  onOpenChange,
  plan,
  onDone,
}: Readonly<LayerState & { plan: Plan; onDone: (start: ExpenseStart) => void }>) {
  const { data: scans } = useQuery(SCANS);
  // The Plan behind stays open for days: what was left then may not be what is left now.
  useEffect(() => {
    if (open) void queryCache.load(SCANS);
  }, [open]);
  const refusal = whyNot(scans);
  const [ticket, setTicket] = useState<NewTicket | null>(null);

  function finish(start: ExpenseStart) {
    setTicket(null);
    onDone(start);
  }
  const scan = useTicketScan(plan, (read, readTicket) => {
    void queryCache.load(SCANS);
    finish({ ticket: readTicket, read });
  });
  const photo = useTicketPhoto((next) => {
    if (refusal) finish({ ticket: next });
    else {
      setTicket(next);
      void scan.read(next);
    }
  });

  function change(isOpen: boolean) {
    if (!isOpen) {
      // Whoever closes it does not want to wait, nor to find this photo again.
      scan.cancel();
      photo.clearProblem();
      setTicket(null);
    }
    onOpenChange(isOpen);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={change}
      title="Escanear ticket"
      readOnly
      footer={
        ticket ? (
          <div key="photo" className="flex flex-col gap-2.5">
            <FormError>{photo.problem ?? scan.error}</FormError>
            {scan.reading ? (
              <Button
                block
                variant="secondary"
                onClick={() => {
                  scan.cancel();
                  setTicket(null);
                }}
              >
                Cancelar
              </Button>
            ) : (
              <>
                <Button block onClick={() => void scan.read(ticket)}>
                  Intentar otra vez
                </Button>
                <Button
                  block
                  variant="secondary"
                  loading={photo.preparing}
                  onClick={() => photo.ask()}
                >
                  Elegir otra foto
                </Button>
                <Button block variant="quiet" onClick={() => finish({ ticket })}>
                  Anotarlo a mano
                </Button>
              </>
            )}
          </div>
        ) : (
          <div key="start" className="flex flex-col gap-2.5">
            <FormError>{photo.problem}</FormError>
            {/* A computer has no camera to point at a ticket: there, the gallery is what matters. */}
            <Button
              block
              className="not-pointer-coarse:hidden"
              icon={<Camera aria-hidden />}
              loading={photo.preparing}
              onClick={() => photo.ask("camera")}
            >
              Tomar foto
            </Button>
            {(["primary", "secondary"] as const).map((variant) => (
              <Button
                key={variant}
                block
                variant={variant}
                className={
                  variant === "primary" ? "pointer-coarse:hidden" : "not-pointer-coarse:hidden"
                }
                icon={<ImageUp aria-hidden />}
                loading={photo.preparing}
                onClick={() => photo.ask()}
              >
                Elegir una foto
              </Button>
            ))}
          </div>
        )
      }
    >
      {photo.input}
      {ticket ? (
        <Reading ticket={ticket} isReading={scan.reading} />
      ) : (
        <div className="flex flex-col gap-4">
          <TicketPanel mood={refusal ? "owes" : "almost"} className="h-40 rounded-lg" />
          {refusal ? (
            <p role="status" className="text-body text-ink">
              {refusal}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-body text-ink">
                Acomoda el ticket completo y derecho, de cerca y con buena luz. Nosotros llenamos el
                gasto y tú lo revisas.
              </p>
              <p className="min-h-5.5 text-body-sm text-ink-muted">
                {scans ? describeRemaining(scans) : null}
              </p>
            </div>
          )}
          {refusal ? null : (
            <p className="border-t border-line pt-3 text-body-sm text-ink-muted">
              La foto la lee una inteligencia artificial en los servidores de Cloudflare. Si se ven
              datos de tu tarjeta, tápalos antes.
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
