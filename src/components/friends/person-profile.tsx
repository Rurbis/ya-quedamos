"use client";

import { Ban, RotateCw, UserMinus, UserPlus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { PlanEmoji } from "@/components/plan/plan-emoji";
import { usePhotoUrl } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { ListRow, RowIcon } from "@/components/ui/list";
import { ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { describeSince, personColor } from "@/lib/friends/describe-friends";
import {
  answerFriendRequest,
  askToBeFriends,
  blockPerson,
  cancelFriendRequest,
  removeFriend,
  unblockPerson,
  type PersonProfile as Profile,
  type PersonState,
  type SharedPlan,
} from "@/lib/friends/friends";
import { planPath } from "@/lib/plans/plan-path";
import { createClient } from "@/lib/supabase/client";
import { personQuery } from "./friend-queries";

/** Somebody the screen already knows by name. */
export type KnownPerson = { id: string; name: string };

const describeState = ({ state, friendsSince, takesRequests }: Profile, name: string): string => {
  const texts: Record<PersonState, string> = {
    none: takesRequests
      ? "Si son amigos, se invitan a sus Planes sin mandar links."
      : "Por ahora no recibe solicitudes de amistad.",
    sent: "Le mandaste una solicitud de amistad. Falta que la acepte.",
    received: "Te mandó una solicitud de amistad.",
    friends: friendsSince ? describeSince(friendsSince) : "Son amigos",
    blocked: `Bloqueaste a ${name}: no te llegan sus solicitudes ni sus invitaciones.`,
  };
  return texts[state];
};

type ActionProps = Readonly<{
  person: KnownPerson;
  profile: Profile;
  /** When there is nothing else to see here. */
  onGone: () => void;
}>;

/** What comes next between the two, according to what they are now. */
function MainAction({ person, profile, onGone }: ActionProps) {
  const main = useTask();
  const other = useTask();
  const { state, requestId, takesRequests } = profile;

  const act = (task: typeof main, action: () => Promise<string>) =>
    void task.run(async () => {
      const said = await action();
      await queryCache.refresh();
      toast(said);
    });
  const answer = (accept: boolean) => async () => {
    await answerFriendRequest(createClient(), requestId ?? "", accept);
    if (!accept) onGone();
    return accept ? `${person.name} y tú ya son amigos` : "Solicitud ignorada";
  };

  const buttons: Record<PersonState, ReactNode> = {
    none: takesRequests ? (
      <Button
        block
        icon={<UserPlus aria-hidden />}
        loading={main.busy}
        onClick={() =>
          act(main, async () =>
            (await askToBeFriends(createClient(), person.id)) === "friends"
              ? `${person.name} y tú ya son amigos`
              : "Solicitud enviada",
          )
        }
      >
        Agregar a mis amigos
      </Button>
    ) : null,
    sent: (
      <Button
        variant="secondary"
        block
        loading={main.busy}
        onClick={() =>
          act(main, async () => {
            await cancelFriendRequest(createClient(), requestId ?? "");
            return "Cancelaste tu solicitud";
          })
        }
      >
        Cancelar solicitud
      </Button>
    ),
    received: (
      <>
        <Button
          block
          loading={main.busy}
          disabled={other.busy}
          onClick={() => act(main, answer(true))}
        >
          Aceptar
        </Button>
        <Button
          variant="secondary"
          block
          loading={other.busy}
          disabled={main.busy}
          onClick={() => act(other, answer(false))}
        >
          Ignorar
        </Button>
      </>
    ),
    friends: null,
    blocked: (
      <Button
        variant="secondary"
        block
        loading={main.busy}
        onClick={() =>
          act(main, async () => {
            await unblockPerson(createClient(), person.id);
            return `Ya no tienes bloqueado a ${person.name}`;
          })
        }
      >
        Desbloquear
      </Button>
    ),
  };
  const error = main.error ?? other.error;
  if (!buttons[state] && !error) return null;
  return (
    <div className="flex flex-col gap-2.5">
      <FormError>{error}</FormError>
      {buttons[state]}
    </div>
  );
}

function SharedPlans({ plans }: Readonly<{ plans: readonly SharedPlan[] }>) {
  if (plans.length === 0) {
    return <p className="text-body-sm text-ink-muted">Por ahora no comparten ningún Plan.</p>;
  }
  return (
    <section aria-label="Planes que comparten">
      <h3 className="text-label text-ink">Planes que comparten</h3>
      <ul className="divide-y divide-line">
        {plans.map(({ id, name, emoji, isArchived }) => (
          <ListRow
            key={id}
            href={planPath(id)}
            prefetch={false}
            leading={<PlanEmoji>{emoji}</PlanEmoji>}
            title={name}
            description={isArchived ? "Archivado" : undefined}
          />
        ))}
      </ul>
    </section>
  );
}

/** Leaving the friendship, or not hearing from somebody again. Each one asks before. */
function WayOut({ person, profile, onGone }: ActionProps) {
  const task = useTask();
  const [asking, setAsking] = useState<"remove" | "block" | null>(null);
  // The words stay while the dialog leaves.
  const [asked, setAsked] = useState<"remove" | "block">("remove");

  function ask(what: "remove" | "block") {
    task.clearError();
    setAsked(what);
    setAsking(what);
  }
  const ways = {
    remove: {
      title: `¿Quitar a ${person.name} de tus amigos?`,
      description: "No se le avisa. Los Planes que comparten siguen igual.",
      confirm: "Quitar",
      run: () => removeFriend(createClient(), person.id),
      done: `${person.name} ya no está en tus amigos`,
    },
    block: {
      title: `¿Bloquear a ${person.name}?`,
      description:
        "Ya no te llegarán sus solicitudes ni sus invitaciones, y no se le avisa. Los Planes que comparten siguen igual: son las cuentas de todos.",
      confirm: "Bloquear",
      run: () => blockPerson(createClient(), person.id),
      done: `Bloqueaste a ${person.name}`,
    },
  } as const;
  const way = ways[asked];

  return (
    <>
      <ul className="divide-y divide-line border-t border-line">
        {profile.state === "friends" ? (
          <ListRow
            leading={
              <RowIcon>
                <UserMinus />
              </RowIcon>
            }
            title="Quitar de mis amigos"
            onSelect={() => ask("remove")}
          />
        ) : null}
        <ListRow
          leading={
            <RowIcon tone="danger">
              <Ban />
            </RowIcon>
          }
          title={<span className="text-danger">Bloquear</span>}
          description="Para no recibir nada de esta persona"
          onSelect={() => ask("block")}
        />
      </ul>
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={() => setAsking(null)}
        title={way.title}
        description={way.description}
        confirmLabel={way.confirm}
        cancelLabel="Mejor no"
        destructive
        loading={task.busy}
        error={task.error}
        onConfirm={() =>
          void task.run(async () => {
            await way.run();
            await queryCache.refresh();
            setAsking(null);
            onGone();
            toast(way.done);
          })
        }
      />
    </>
  );
}

type PersonProfileProps = {
  person: KnownPerson;
  colorIndex?: number;
  /** After ignoring, removing or blocking them. */
  onGone: () => void;
  /** What else can be done with them, e.g. as a member of a Plan. */
  children?: ReactNode;
};

/**
 * Who somebody is to this person: their photo, since when they are friends and the Plans they share.
 * Never their email, their other Plans or what they owe (SPEC-friends §3).
 */
export function PersonProfile({
  person,
  colorIndex = personColor(person.id),
  onGone,
  children,
}: Readonly<PersonProfileProps>) {
  const query = personQuery(person.id);
  const { data: profile, error } = useQuery(query);
  const photoUrl = usePhotoUrl(profile?.photoPath ?? null);

  if (profile === undefined) {
    if (error === undefined) return <ListSkeleton rows={2} label="Cargando el perfil" />;
    return (
      <ErrorState
        title="No pudimos cargar el perfil"
        description={describeError(error)}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => void queryCache.load(query)}
          >
            Reintentar
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <Avatar size="lg" name={person.name} colorIndex={colorIndex} photoUrl={photoUrl} />
        <p className="min-w-0 flex-1 text-body text-ink">
          {profile
            ? describeState(profile, person.name)
            : "Ya no son amigos ni comparten ningún Plan."}
        </p>
      </div>
      {profile ? (
        <>
          <MainAction person={person} profile={profile} onGone={onGone} />
          <SharedPlans plans={profile.plans} />
        </>
      ) : null}
      {children}
      {profile && profile.state !== "blocked" ? (
        <WayOut person={person} profile={profile} onGone={onGone} />
      ) : null}
    </div>
  );
}

/** The profile in a sheet, for the lists of people: `show` opens it. */
export function usePersonSheet() {
  const [person, setPerson] = useState<KnownPerson | null>(null);
  const [open, setOpen] = useState(false);
  return {
    show(chosen: KnownPerson) {
      setPerson(chosen);
      setOpen(true);
    },
    sheet: (
      <Sheet open={open} onOpenChange={setOpen} title={person?.name ?? ""}>
        {person ? (
          <PersonProfile key={person.id} person={person} onGone={() => setOpen(false)} />
        ) : null}
      </Sheet>
    ),
  };
}
