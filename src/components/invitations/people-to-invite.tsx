"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { usePlan } from "@/components/plan/plan-provider";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ListRow, ListSection } from "@/components/ui/list";
import { RadioList } from "@/components/ui/radio-list";
import { ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { personColor } from "@/lib/friends/describe-friends";
import { FRIENDS_PATH } from "@/lib/friends/friend-link";
import {
  cancelPersonInvite,
  invitePerson,
  type PersonToInvite,
} from "@/lib/invitations/person-invites";
import { currentMembers, type Member } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { peopleToInviteQuery } from "./invitation-queries";

function describePerson({ state, wasMember }: PersonToInvite): string | undefined {
  if (state === "invited") return "Invitación enviada";
  if (state === "declined") return "Dijo que no hace poco";
  if (state === "asked") return "Ya pidió entrar: responde en Quieren unirse";
  return wasMember ? "Ya estuvo en este Plan" : undefined;
}

type RowProps = {
  person: PersonToInvite;
  photoUrl?: string;
  /** Asks first whether it is somebody without an account who is already in the Plan. */
  onAsk?: () => void;
};

function PersonRow({ person, photoUrl, onAsk }: Readonly<RowProps>) {
  const { id: planId } = usePlan();
  const task = useTask();
  const { id, name, state, inviteId } = person;

  function invite() {
    if (onAsk) return onAsk();
    void task.run(async () => {
      await invitePerson(createClient(), planId, id);
      await queryCache.refresh();
      toast(`Invitaste a ${name}`);
    });
  }

  return (
    <>
      <ListRow
        leading={<Avatar name={name} colorIndex={personColor(id)} photoUrl={photoUrl} />}
        title={name}
        description={describePerson(person)}
        trailing={
          state === "free" ? (
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Invitar a ${name}`}
              loading={task.busy}
              onClick={invite}
            >
              Invitar
            </Button>
          ) : state === "invited" && inviteId ? (
            <Button
              size="sm"
              variant="quiet"
              aria-label={`Cancelar la invitación a ${name}`}
              loading={task.busy}
              onClick={() =>
                void task.run(async () => {
                  await cancelPersonInvite(createClient(), planId, inviteId);
                  await queryCache.refresh();
                  toast("Invitación cancelada");
                })
              }
            >
              Cancelar
            </Button>
          ) : null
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

const SOMEBODY_NEW = "new";

/** With people without an account in the Plan, the one invited may be one of them. */
function ChoosePlace({
  person,
  places,
  onDone,
}: Readonly<{ person: PersonToInvite; places: readonly Member[]; onDone: () => void }>) {
  const { id: planId } = usePlan();
  const [place, setPlace] = useState(SOMEBODY_NEW);
  const task = useTask();
  return (
    <div className="flex flex-col gap-4">
      <RadioList
        legend={`¿${person.name} es alguien que ya agregaste?`}
        help="Si lo es, al aceptar se queda con su lugar y sus gastos."
        value={place}
        onValueChange={setPlace}
        options={[
          { value: SOMEBODY_NEW, label: "No, es alguien nuevo" },
          ...places.map((member) => ({
            value: member.id,
            label: `Sí, es ${member.name}`,
            leading: <Avatar name={member.name} colorIndex={member.position} pending />,
          })),
        ]}
      />
      <FormError>{task.error}</FormError>
      <div className="flex flex-col gap-2.5">
        <Button
          block
          loading={task.busy}
          onClick={() =>
            void task.run(async () => {
              const claimed = place === SOMEBODY_NEW ? undefined : place;
              await invitePerson(createClient(), planId, person.id, claimed);
              await queryCache.refresh();
              onDone();
              toast(`Invitaste a ${person.name}`);
            })
          }
        >
          Mandar invitación
        </Button>
        <Button variant="secondary" block disabled={task.busy} onClick={onDone}>
          Regresar a la lista
        </Button>
      </div>
    </div>
  );
}

/** Friends, and people of the admin's other Plans, each with the button to invite them. */
export function PeopleToInvite({ onUseLink }: Readonly<{ onUseLink: () => void }>) {
  const plan = usePlan();
  const query = peopleToInviteQuery(plan.id);
  const { data: people, error } = useQuery(query);
  const photos = usePhotoUrls(people?.map(({ photoPath }) => photoPath) ?? []);
  const [asking, setAsking] = useState<PersonToInvite | null>(null);
  const places = currentMembers(plan).filter(({ userId }) => userId === null);

  if (asking) {
    return <ChoosePlace person={asking} places={places} onDone={() => setAsking(null)} />;
  }
  if (!people) {
    if (error === undefined) return <ListSkeleton label="Cargando a tus amigos" />;
    return (
      <ErrorState
        title="No pudimos cargar a tus amigos"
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
  if (people.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-body text-pretty text-ink">
          Todavía no tienes a quién invitar por aquí. Agrega a tus amigos, o mándales un link.
        </p>
        <div className="flex flex-col gap-2.5">
          <ButtonLink href={FRIENDS_PATH} block>
            Agregar amigos
          </ButtonLink>
          <Button variant="secondary" block onClick={onUseLink}>
            Crear un link
          </Button>
        </div>
      </div>
    );
  }

  const groups = [
    { title: "Tus amigos", people: people.filter(({ isFriend }) => isFriend) },
    { title: "De tus otros Planes", people: people.filter(({ isFriend }) => !isFriend) },
  ].filter((group) => group.people.length > 0);
  return (
    <div>
      {groups.map((group) => (
        <ListSection key={group.title} title={group.title}>
          {group.people.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              photoUrl={person.photoPath ? photos[person.photoPath] : undefined}
              // Whoever was in the Plan gets their own place back.
              onAsk={places.length > 0 && !person.wasMember ? () => setAsking(person) : undefined}
            />
          ))}
        </ListSection>
      ))}
    </div>
  );
}
