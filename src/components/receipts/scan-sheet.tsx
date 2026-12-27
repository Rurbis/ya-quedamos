"use client";

import { Camera, ImageUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TicketPanel } from "@/components/brand/ticket";
import { useQuery } from "@/components/data/use-query";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { queryCache } from "@/lib/data/query-cache";
import { nameDayInside, nameTime, toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import type { NewTicket } from "@/lib/expenses/draft";
import type { Expense } from "@/lib/expenses/expenses";
import { formatMoney } from "@/lib/money/format-money";
import { parseMoney } from "@/lib/money/parse-money";
import type { Plan } from "@/lib/plans/plans";
import type { ExpenseStart } from "@/lib/receipts/kept-form";
import { stopReading } from "@/lib/receipts/read-once";
import { loadMyScans, type MyScans } from "@/lib/receipts/tickets";
import { unsavedTickets, type UnsavedTicket } from "@/lib/receipts/unsaved-tickets";
import { createClient } from "@/lib/supabase/client";
import { DiscardTicket } from "./discard-ticket";
import { KnownExpenses, RecentTickets } from "./known-expense";
import { TicketImage } from "./ticket-image";
import { useTicketPhoto } from "./use-ticket-photo";
import { useTicketScan } from "./use-ticket-scan";
import { useUnsavedTickets } from "./use-unsaved-tickets";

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

/** The one that was left halfway, to go on with it instead of reading it again. */
function Unsaved({
  ticket: { ticket, read, form, savedAt },
  currency,
  refusal,
}: Readonly<{ ticket: UnsavedTicket; currency: string; refusal: string | null }>) {
  const { description, amount } = form?.draft ?? read?.draft ?? {};
  const amountMinor = amount ? parseMoney(amount, currency) : null;
  const day = new Date(savedAt);
  const isRead = Boolean(read ?? form?.hints);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4 rounded-lg bg-surface p-4">
        {ticket ? (
          <TicketImage
            ticket={ticket}
            alt="La foto del ticket que dejaste a medias"
            className="h-32 w-24 shrink-0 rounded-md object-cover object-top"
          />
        ) : null}
        {/* With large letters it goes under the photo instead of being squeezed beside it. */}
        <div className="flex min-w-0 flex-[1_1_9rem] flex-col gap-1">
          <h3 className="text-heading wrap-anywhere text-ink">
            {description || "Ticket sin guardar"}
          </h3>
          {amountMinor ? (
            <p className="text-heading text-brand-ink tabular-nums">
              {formatMoney(amountMinor, currency)}
            </p>
          ) : null}
          <p className="text-body-sm text-ink-muted">
            Lo dejaste {nameDayInside(toDay(day))}, {nameTime(day)}
          </p>
        </div>
      </div>
      <p role="status" className="text-body text-ink">
        Tienes un ticket sin guardar en este Plan.{" "}
        {isRead
          ? "Ya está leído: si continúas, no gastas otro escaneo."
          : (refusal ?? "Todavía no se lee: si continúas, lo leemos.")}
      </p>
    </div>
  );
}

/** The photo is already in the Plan. It says so before spending a reading, and lets them decide. */
function Repeated({ plan, expense }: Readonly<{ plan: Plan; expense: Expense }>) {
  return (
    <div className="flex flex-col gap-2">
      <TicketPanel mood="almost" className="mb-2 h-40 rounded-lg" />
      <h3 className="text-heading text-ink">Parece que este ticket ya está en el Plan</h3>
      <p role="status" className="text-body text-ink">
        La foto es igual a la de este gasto. Tócalo para compararlas. Todavía no usamos ningún
        escaneo.
      </p>
      <KnownExpenses plan={plan} expenses={[expense]} />
    </div>
  );
}

/**
 * Takes the photo of a ticket and has it read. Nothing is saved here: it ends in the form of a new
 * expense, which somebody has to check. What is closed halfway waits on the device (SPEC-receipts §3).
 */
export function ScanSheet({
  open,
  onOpenChange,
  plan,
  onDone,
}: Readonly<LayerState & { plan: Plan; onDone: (start: ExpenseStart) => void }>) {
  const { data: scans } = useQuery(SCANS);
  const unsaved = useUnsavedTickets().get(plan.me.id);
  // The Plan behind stays open for days: what was left then may not be what is left now.
  useEffect(() => {
    if (!open) return;
    void queryCache.load(SCANS);
    void unsavedTickets.load();
  }, [open]);
  const refusal = whyNot(scans);
  const [ticket, setTicket] = useState<NewTicket | null>(null);
  const [discarding, setDiscarding] = useState(false);

  // The answer may come once nobody is here to see it: closed, or on another screen.
  const isAttended = useRef(false);
  useEffect(() => {
    isAttended.current = open;
    return () => {
      isAttended.current = false;
    };
  }, [open]);

  const scan = useTicketScan(plan, {
    onRead(read, readTicket) {
      void queryCache.load(SCANS);
      if (isAttended.current) onDone({ ticket: readTicket, read });
      else {
        toast("Tu ticket ya está leído", {
          description: `Quedó como borrador en «${plan.name}»: toca Escanear para continuar.`,
        });
      }
    },
    onFailed() {
      if (isAttended.current) return;
      toast("No pudimos leer tu ticket", {
        description: `La foto quedó en «${plan.name}»: toca Escanear para intentarlo otra vez.`,
      });
    },
  });
  const photo = useTicketPhoto((next) => start(next));

  function start(next: NewTicket) {
    if (refusal) onDone({ ticket: next });
    else {
      setTicket(next);
      void scan.read(next);
    }
  }

  // What was left on the screen stays while the sheet goes away; the next time it starts over, unless
  // it is still reading.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && !scan.reading) {
      setTicket(null);
      scan.clear();
      photo.clearProblem();
    }
  }

  function change(isOpen: boolean) {
    if (!isOpen && open && scan.reading) {
      toast("Seguimos leyendo tu ticket", {
        description: "Te avisamos cuando esté listo. Queda guardado como borrador.",
      });
    }
    onOpenChange(isOpen);
  }

  function resume(kept: UnsavedTicket) {
    if (kept.read || kept.form || !kept.ticket) onDone(kept);
    else start(kept.ticket);
  }

  function discard(kept: UnsavedTicket) {
    if (kept.ticket) stopReading(kept.ticket.id);
    unsavedTickets.remove(plan.me.id);
    setDiscarding(false);
  }

  function renderFooter() {
    if (ticket && scan.same) {
      return (
        <div key="same" className="flex flex-col gap-2.5">
          <Button block onClick={() => onOpenChange(false)}>
            Es el mismo, no escanear
          </Button>
          <Button
            block
            variant="secondary"
            onClick={() => void scan.read(ticket, { evenIfSame: true })}
          >
            Es otro, escanearlo
          </Button>
        </div>
      );
    }
    if (ticket) {
      return (
        <div key="photo" className="flex flex-col gap-2.5">
          <FormError>{photo.problem ?? scan.error}</FormError>
          {scan.reading ? (
            <Button
              block
              variant="secondary"
              onClick={() => {
                scan.cancel();
                unsavedTickets.remove(plan.me.id);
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
              <Button block variant="quiet" onClick={() => onDone({ ticket })}>
                Anotarlo a mano
              </Button>
            </>
          )}
        </div>
      );
    }
    if (unsaved) {
      return (
        <div key="unsaved" className="flex flex-col gap-2.5">
          <Button block onClick={() => resume(unsaved)}>
            Continuar con este ticket
          </Button>
          <Button block variant="secondary" onClick={() => setDiscarding(true)}>
            Descartar y escanear otro
          </Button>
        </div>
      );
    }
    return (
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
    );
  }

  function renderContent() {
    if (ticket && scan.same) return <Repeated plan={plan} expense={scan.same} />;
    if (ticket) return <Reading ticket={ticket} isReading={scan.reading} />;
    if (unsaved) return <Unsaved ticket={unsaved} currency={plan.currency} refusal={refusal} />;
    return (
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
        <RecentTickets plan={plan} />
        {refusal ? null : (
          <p className="border-t border-line pt-3 text-body-sm text-ink-muted">
            La foto la lee una inteligencia artificial en los servidores de Cloudflare. Si se ven
            datos de tu tarjeta, tápalos antes.
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={change}
        title="Escanear ticket"
        readOnly
        footer={renderFooter()}
      >
        {photo.input}
        {renderContent()}
      </Sheet>
      {unsaved ? (
        <DiscardTicket
          open={discarding}
          onOpenChange={setDiscarding}
          ticket={unsaved}
          confirmLabel="Descartar y escanear otro"
          onConfirm={() => discard(unsaved)}
        />
      ) : null}
    </>
  );
}
