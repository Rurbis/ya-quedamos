"use client";

import { ChevronLeft, Link2, UserPlus, Users } from "lucide-react";
import { useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { useQuery } from "@/components/data/use-query";
import { AddMemberForm } from "@/components/plan/member-sheets";
import { usePlan } from "@/components/plan/plan-provider";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { OneLine } from "@/components/ui/one-line";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ShareLink } from "@/components/ui/share-link";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import {
  describeInvite,
  MAX_INVITE_PEOPLE,
  readPeopleLimit,
} from "@/lib/invitations/describe-invite";
import {
  DEFAULT_INVITE_DAYS,
  INVITE_DAYS,
  createInvite,
  revokeInvite,
  type Invite,
  type InviteDays,
} from "@/lib/invitations/invitations";
import { endingOf, inviteMessage, invitePath } from "@/lib/invitations/invite-link";
import { cleanDisplayName, findNameProblem, MAX_NAME_LENGTH } from "@/lib/profile/display-name";
import { createClient } from "@/lib/supabase/client";
import { invitesQuery } from "./invitation-queries";
import { PeopleToInvite } from "./people-to-invite";

const DURATIONS = INVITE_DAYS.map((days) => ({
  value: String(days),
  label: days === 1 ? "1 día" : `${days} días`,
}));

function NewLink({ onCreated }: Readonly<{ onCreated: (url: string) => void }>) {
  const { id } = usePlan();
  const [days, setDays] = useState<InviteDays>(DEFAULT_INVITE_DAYS);
  const [name, setName] = useState("");
  const [people, setPeople] = useState("");
  const [problem, setProblem] = useState<"name" | "people" | null>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const peopleField = useRef<HTMLInputElement>(null);
  const task = useTask();

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (task.busy) return;
    const cleanName = cleanDisplayName(name);
    const maxPeople = readPeopleLimit(people);
    if (findNameProblem(cleanName) === "long") {
      setProblem("name");
      nameField.current?.focus();
      return;
    }
    if (maxPeople === "wrong") {
      setProblem("people");
      peopleField.current?.focus();
      return;
    }
    setProblem(null);
    void task.run(async () => {
      const token = await createInvite(createClient(), id, {
        days,
        name: cleanName || null,
        maxPeople,
      });
      onCreated(`${window.location.origin}${invitePath(token)}`);
      await queryCache.refresh();
    });
  }

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      <SegmentedControl
        legend="¿Cuánto dura el link?"
        name="duration"
        options={DURATIONS}
        value={String(days)}
        onValueChange={(value) =>
          setDays(INVITE_DAYS.find((option) => String(option) === value) ?? DEFAULT_INVITE_DAYS)
        }
      />
      <TextField
        ref={nameField}
        label="Nombre (opcional)"
        help="Para distinguirlo de tus otros links. Solo lo ven los admins."
        placeholder="Grupo de la playa"
        autoComplete="off"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={
          problem === "name" ? `Es muy largo: usa hasta ${MAX_NAME_LENGTH} caracteres` : undefined
        }
      />
      <TextField
        ref={peopleField}
        label="Máximo de personas (opcional)"
        placeholder="Sin límite"
        inputMode="numeric"
        autoComplete="off"
        value={people}
        onChange={(event) => setPeople(event.target.value)}
        error={problem === "people" ? `Escribe un número del 1 al ${MAX_INVITE_PEOPLE}` : undefined}
      />
      <FormError>{task.error}</FormError>
      <Button type="submit" block icon={<Link2 aria-hidden />} loading={task.busy}>
        Crear link
      </Button>
    </form>
  );
}

/** The only time the link shows: the database keeps no copy of it. */
function ReadyLink({ url }: Readonly<{ url: string }>) {
  const { name } = usePlan();
  return (
    <ShareLink
      label="Tu link está listo"
      help="Mándalo ahora: por seguridad, no lo volvemos a mostrar."
      url={url}
      message={inviteMessage(name, url)}
    />
  );
}

type RevokedProps = {
  /** With the link that was cancelled, which may be the one on the screen. */
  onRevoked: (invite: Invite) => void;
};

function ActiveLink({ invite, onRevoked }: Readonly<{ invite: Invite } & RevokedProps>) {
  const plan = usePlan();
  const task = useTask();
  const { title, details, which } = describeInvite(invite, plan.me.id);
  return (
    <>
      <ListRow
        wrap
        title={<OneLine>{title}</OneLine>}
        description={details.map((detail) => (
          <span key={detail} className="block">
            {detail}
          </span>
        ))}
        trailing={
          <Button
            size="sm"
            variant="quiet"
            aria-label={`Cancelar el link ${which}`}
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await revokeInvite(createClient(), plan.id, invite.id);
                onRevoked(invite);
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

function ActiveLinks({ onRevoked }: Readonly<RevokedProps>) {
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

function LinkStep() {
  const [url, setUrl] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-5">
      {url ? <ReadyLink url={url} /> : <NewLink onCreated={setUrl} />}
      <ActiveLinks
        onRevoked={({ ending }) =>
          setUrl((current) => (current && endingOf(current) === ending ? null : current))
        }
      />
    </div>
  );
}

type Way = "people" | "link" | "add";
const WAYS: Record<
  Way,
  { icon: ReactNode; option: string; hint: string; title: string; description: string }
> = {
  people: {
    icon: <Users />,
    option: "Invitar a tus amigos",
    hint: "Les llega la invitación y entran al aceptarla",
    title: "Invitar a tus amigos",
    description: "Les llega un aviso. Al aceptar, entran directo al Plan.",
  },
  link: {
    icon: <Link2 />,
    option: "Crear un link",
    hint: "Para mandarlo por WhatsApp o donde quieras",
    title: "Invitar con un link",
    description: "Nadie entra hasta que un admin lo acepte.",
  },
  add: {
    icon: <UserPlus />,
    option: "Agregar a alguien sin cuenta",
    hint: "Para dividir con quien no usa la app",
    title: "Agregar a alguien",
    description:
      "Para quien no tiene cuenta, o todavía no. Podrás dividir gastos con esa persona desde ya.",
  },
};

function Ways({ onChoose }: Readonly<{ onChoose: (way: Way) => void }>) {
  return (
    <ul className="divide-y divide-line">
      {(["people", "link", "add"] as const).map((way) => (
        <ListRow
          key={way}
          leading={<RowIcon>{WAYS[way].icon}</RowIcon>}
          title={WAYS[way].option}
          description={WAYS[way].hint}
          onSelect={() => onChoose(way)}
        />
      ))}
    </ul>
  );
}

/** Every way to bring people into the Plan. For admins. */
export function InviteSheet({ open, onOpenChange }: Readonly<LayerState>) {
  const [way, setWay] = useState<Way | null>(null);

  function close() {
    setWay(null);
    onOpenChange(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={close}
      title={way ? WAYS[way].title : "Invitar"}
      description={way ? WAYS[way].description : undefined}
    >
      {!open ? null : way === null ? (
        <Ways onChoose={setWay} />
      ) : (
        <div className="flex flex-col gap-5">
          {way === "people" ? (
            <PeopleToInvite onUseLink={() => setWay("link")} />
          ) : way === "link" ? (
            <LinkStep />
          ) : (
            <AddMemberForm onDone={close} />
          )}
          <Button
            variant="quiet"
            block
            icon={<ChevronLeft aria-hidden />}
            onClick={() => setWay(null)}
          >
            Otras formas de invitar
          </Button>
        </div>
      )}
    </Sheet>
  );
}
