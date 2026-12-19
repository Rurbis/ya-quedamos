"use client";

import { Copy, Link2, MessageCircle, Share2, UserPlus } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { AddMemberForm } from "@/components/plan/member-sheets";
import { usePlan } from "@/components/plan/plan-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import {
  DEFAULT_INVITE_DAYS,
  INVITE_DAYS,
  createInvite,
  revokeInvite,
  type Invite,
  type InviteDays,
} from "@/lib/invitations/invitations";
import { inviteMessage, invitePath, whatsAppUrl } from "@/lib/invitations/invite-link";
import { createClient } from "@/lib/supabase/client";
import { invitesQuery } from "./invitation-queries";

const DURATIONS = INVITE_DAYS.map((days) => ({
  value: String(days),
  label: days === 1 ? "1 día" : `${days} días`,
}));

function NewLink({ onCreated }: Readonly<{ onCreated: (url: string) => void }>) {
  const { id } = usePlan();
  const [days, setDays] = useState<InviteDays>(DEFAULT_INVITE_DAYS);
  const task = useTask();
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        legend="¿Cuánto dura el link?"
        name="duration"
        options={DURATIONS}
        value={String(days)}
        onValueChange={(value) =>
          setDays(INVITE_DAYS.find((option) => String(option) === value) ?? DEFAULT_INVITE_DAYS)
        }
      />
      <FormError>{task.error}</FormError>
      <Button
        block
        icon={<Link2 aria-hidden />}
        loading={task.busy}
        onClick={() =>
          void task.run(async () => {
            const token = await createInvite(createClient(), id, days);
            onCreated(`${window.location.origin}${invitePath(token)}`);
            await queryCache.refresh();
          })
        }
      >
        Crear link
      </Button>
    </div>
  );
}

/** The only time the link shows: the database keeps no copy of it. */
function ReadyLink({ url }: Readonly<{ url: string }>) {
  const { name } = usePlan();
  const message = inviteMessage(name, url);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado");
    } catch {
      toast("No se pudo copiar. Mantén presionado el link para copiarlo.");
    }
  }

  async function share() {
    try {
      await navigator.share({ text: message });
    } catch (error) {
      // Closing the menu without choosing is not a failure.
      if (error instanceof Error && error.name === "AbortError") return;
      toast("No se pudo abrir el menú para compartir. Copia el link.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <TextField
        label="Tu link está listo"
        help="Mándalo ahora: por seguridad, no lo volvemos a mostrar."
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
      />
      <ButtonLink
        block
        href={whatsAppUrl(message)}
        target="_blank"
        rel="noopener noreferrer"
        icon={<MessageCircle aria-hidden />}
      >
        Mandar por WhatsApp
      </ButtonLink>
      <div className="grid gap-2.5 xs:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
        <Button variant="secondary" icon={<Copy aria-hidden />} onClick={() => void copy()}>
          Copiar
        </Button>
        {"share" in navigator ? (
          <Button variant="secondary" icon={<Share2 aria-hidden />} onClick={() => void share()}>
            Compartir
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function ActiveLink({
  invite: { id, createdBy, expiresAt },
  onRevoked,
}: Readonly<{ invite: Invite; onRevoked: () => void }>) {
  const plan = usePlan();
  const task = useTask();
  const expiry = describeDay(new Date(expiresAt));
  return (
    <>
      <ListRow
        title={`Vence ${expiry}`}
        description={`Lo creó ${createdBy}`}
        trailing={
          <Button
            size="sm"
            variant="quiet"
            aria-label={`Cancelar el link que vence ${expiry}`}
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await revokeInvite(createClient(), plan.id, id);
                onRevoked();
                await queryCache.refresh();
                toast("Ese link ya no sirve");
              })
            }
          >
            Cancelar
          </Button>
        }
      />
      {task.error ? (
        <li className="pb-2">
          <FormError>{task.error}</FormError>
        </li>
      ) : null}
    </>
  );
}

function ActiveLinks({ onRevoked }: Readonly<{ onRevoked: () => void }>) {
  const { data: invites, error } = useQuery(invitesQuery(usePlan().id));
  if (invites === undefined) {
    return error === undefined ? null : <FormError>{describeError(error)}</FormError>;
  }
  if (invites.length === 0) return null;
  return (
    <section aria-label="Links activos">
      <h3 className="text-label text-ink">Links activos</h3>
      <ul className="divide-y divide-line">
        {invites.map((invite) => (
          <ActiveLink key={invite.id} invite={invite} onRevoked={onRevoked} />
        ))}
      </ul>
    </section>
  );
}

function InviteStep({ onAddByHand }: Readonly<{ onAddByHand: () => void }>) {
  const [url, setUrl] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-5">
      {url ? <ReadyLink url={url} /> : <NewLink onCreated={setUrl} />}
      {/* Nobody can tell which of them is the one on screen, so it goes away with any of them. */}
      <ActiveLinks onRevoked={() => setUrl(null)} />
      <ul className="border-t border-line">
        <ListRow
          leading={
            <RowIcon>
              <UserPlus />
            </RowIcon>
          }
          title="Agregar a alguien sin cuenta"
          description="Para dividir con quien no usa la app"
          onSelect={onAddByHand}
        />
      </ul>
    </div>
  );
}

/** Every way to bring people into the Plan. For admins. */
export function InviteSheet({ open, onOpenChange }: Readonly<LayerState>) {
  const [step, setStep] = useState<"invite" | "add">("invite");

  function close() {
    setStep("invite");
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title={step === "invite" ? "Invitar" : "Agregar a alguien"}
      description={
        step === "invite"
          ? "Manda un link a tus amigos. Nadie entra hasta que un admin lo acepte."
          : "Para quien no tiene cuenta, o todavía no. Podrás dividir gastos con esa persona desde ya."
      }
    >
      {open ? (
        step === "invite" ? (
          <InviteStep onAddByHand={() => setStep("add")} />
        ) : (
          <AddMemberForm onDone={close} />
        )
      ) : null}
    </Sheet>
  );
}
