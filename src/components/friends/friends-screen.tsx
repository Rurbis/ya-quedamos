"use client";

import { ChevronRight, RotateCw, UserPlus } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { TopBar } from "@/components/shell/top-bar";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ListCard, ListRow } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { Section } from "@/components/ui/section";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { HOME_PATH } from "@/lib/auth/return-path";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { countPlansInCommon, describeSince, personColor } from "@/lib/friends/describe-friends";
import {
  answerFriendRequest,
  cancelFriendRequest,
  setTakesRequests,
  unblockPerson,
  type BlockedPerson,
  type Friend,
  type FriendRequest,
} from "@/lib/friends/friends";
import { createClient } from "@/lib/supabase/client";
import { FriendLinkSheet } from "./friend-link-sheet";
import {
  blocksQuery,
  friendRequestsQuery,
  friendSettingsQuery,
  friendsQuery,
} from "./friend-queries";
import { usePersonSheet, type KnownPerson } from "./person-profile";

type Show = (person: KnownPerson) => void;

/** Under its row, inside the list. */
const RowError = ({ children }: Readonly<{ children: string | null }>) =>
  children ? (
    <li className="pb-2">
      <FormError>{children}</FormError>
    </li>
  ) : null;

function Received({
  request: { id, personId, name, plansInCommon },
  photoUrl,
  onShow,
}: Readonly<{ request: FriendRequest; photoUrl?: string; onShow: Show }>) {
  const accepting = useTask();
  const ignoring = useTask();
  const answer = (task: typeof accepting, accept: boolean) =>
    void task.run(async () => {
      await answerFriendRequest(createClient(), id, accept);
      await queryCache.refresh();
      toast(accept ? `${name} y tú ya son amigos` : "Solicitud ignorada");
    });
  return (
    <>
      <ListRow
        leading={<Avatar name={name} colorIndex={personColor(personId)} photoUrl={photoUrl} />}
        title={name}
        description={countPlansInCommon(plansInCommon)}
        trailing={<ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />}
        onSelect={() => onShow({ id: personId, name })}
        footer={
          <>
            <Button
              size="sm"
              aria-label={`Aceptar a ${name}`}
              loading={accepting.busy}
              disabled={ignoring.busy}
              onClick={() => answer(accepting, true)}
            >
              Aceptar
            </Button>
            <Button
              size="sm"
              variant="secondary"
              aria-label={`Ignorar a ${name}`}
              loading={ignoring.busy}
              disabled={accepting.busy}
              onClick={() => answer(ignoring, false)}
            >
              Ignorar
            </Button>
          </>
        }
      />
      <RowError>{accepting.error ?? ignoring.error}</RowError>
    </>
  );
}

function Sent({
  request: { id, personId, name },
  photoUrl,
}: Readonly<{ request: FriendRequest; photoUrl?: string }>) {
  const task = useTask();
  return (
    <>
      <ListRow
        leading={<Avatar name={name} colorIndex={personColor(personId)} photoUrl={photoUrl} />}
        title={name}
        description="Solicitud enviada"
        trailing={
          <Button
            size="sm"
            variant="quiet"
            aria-label={`Cancelar la solicitud a ${name}`}
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await cancelFriendRequest(createClient(), id);
                await queryCache.refresh();
                toast("Cancelaste tu solicitud");
              })
            }
          >
            Cancelar
          </Button>
        }
      />
      <RowError>{task.error}</RowError>
    </>
  );
}

function Requests({ onShow }: Readonly<{ onShow: Show }>) {
  const { data } = useQuery(friendRequestsQuery);
  const received = data?.received ?? [];
  const photos = usePhotoUrls(received.map(({ photoPath }) => photoPath));
  if (received.length === 0) return null;
  return (
    <Section title="Solicitudes">
      <ListCard>
        <ul className="divide-y divide-line">
          {received.map((request) => (
            <Received
              key={request.id}
              request={request}
              photoUrl={request.photoPath ? photos[request.photoPath] : undefined}
              onShow={onShow}
            />
          ))}
        </ul>
      </ListCard>
    </Section>
  );
}

function SentRequests() {
  const { data } = useQuery(friendRequestsQuery);
  const sent = data?.sent ?? [];
  const photos = usePhotoUrls(sent.map(({ photoPath }) => photoPath));
  if (sent.length === 0) return null;
  return (
    <Section title="Solicitudes que mandaste">
      <ListCard>
        <ul className="divide-y divide-line">
          {sent.map((request) => (
            <Sent
              key={request.id}
              request={request}
              photoUrl={request.photoPath ? photos[request.photoPath] : undefined}
            />
          ))}
        </ul>
      </ListCard>
    </Section>
  );
}

function FriendList({ friends, onShow }: Readonly<{ friends: readonly Friend[]; onShow: Show }>) {
  const photos = usePhotoUrls(friends.map(({ photoPath }) => photoPath));
  return (
    <ListCard>
      <ul className="divide-y divide-line">
        {friends.map(({ id, name, photoPath, since }) => (
          <ListRow
            key={id}
            leading={
              <Avatar
                name={name}
                colorIndex={personColor(id)}
                photoUrl={photoPath ? photos[photoPath] : undefined}
              />
            }
            title={name}
            description={describeSince(since)}
            trailing={<ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />}
            onSelect={() => onShow({ id, name })}
          />
        ))}
      </ul>
    </ListCard>
  );
}

function Friends({ onShow, onAdd }: Readonly<{ onShow: Show; onAdd: () => void }>) {
  const { data: friends, error } = useQuery(friendsQuery);

  if (!friends) {
    if (error === undefined) return <ListSkeleton label="Cargando tus amigos" />;
    return (
      <ErrorState
        title="No pudimos cargar tus amigos"
        description={describeError(error)}
        action={
          <Button
            variant="secondary"
            icon={<RotateCw aria-hidden />}
            onClick={() => void queryCache.load(friendsQuery)}
          >
            Reintentar
          </Button>
        }
      />
    );
  }
  if (friends.length === 0) {
    return (
      <EmptyState
        ticket="calm"
        title="Aquí van tus amigos"
        description="Mándales tu link o enséñales tu código QR. Después se invitan a sus Planes con un toque."
        action={
          <Button icon={<UserPlus aria-hidden />} onClick={onAdd}>
            Agregar amigos
          </Button>
        }
      />
    );
  }
  return (
    <Section
      title="Tus amigos"
      action={
        <Button size="sm" variant="secondary" icon={<UserPlus aria-hidden />} onClick={onAdd}>
          Agregar
        </Button>
      }
    >
      <FriendList friends={friends} onShow={onShow} />
    </Section>
  );
}

function TakesRequests() {
  const { data: settings } = useQuery(friendSettingsQuery);
  const task = useTask();
  // What was chosen shows at once, and stays if it was saved.
  const [chosen, setChosen] = useState<boolean | null>(null);
  if (!settings) return null;
  return (
    <Section title="Quién te puede agregar">
      <ListCard className="py-3">
        <Switch
          label="Recibir solicitudes de amistad"
          description="Si lo apagas, nadie te puede mandar solicitudes y tu link deja de funcionar."
          checked={chosen ?? settings.takesRequests}
          onCheckedChange={(takes) => {
            if (task.busy) return;
            setChosen(takes);
            void task
              .run(async () => {
                await setTakesRequests(createClient(), takes);
                await queryCache.refresh();
              })
              .then(() => setChosen(null));
          }}
        />
        <FormError>{task.error}</FormError>
      </ListCard>
    </Section>
  );
}

function Blocked({ person: { id, name } }: Readonly<{ person: BlockedPerson }>) {
  const task = useTask();
  return (
    <>
      <ListRow
        title={name}
        trailing={
          <Button
            size="sm"
            variant="quiet"
            aria-label={`Desbloquear a ${name}`}
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await unblockPerson(createClient(), id);
                await queryCache.refresh();
                toast(`Ya no tienes bloqueado a ${name}`);
              })
            }
          >
            Desbloquear
          </Button>
        }
      />
      <RowError>{task.error}</RowError>
    </>
  );
}

function Blocks() {
  const { data: blocked = [] } = useQuery(blocksQuery);
  if (blocked.length === 0) return null;
  return (
    <Section title="Personas que bloqueaste">
      <ListCard>
        <ul className="divide-y divide-line">
          {blocked.map((person) => (
            <Blocked key={person.id} person={person} />
          ))}
        </ul>
      </ListCard>
    </Section>
  );
}

/** Friends, the requests that wait and one's own link (SPEC-friends §4). */
export function FriendsScreen() {
  const [adding, setAdding] = useState(false);
  const { show, sheet } = usePersonSheet();
  return (
    <>
      <TopBar title="Amigos" back={{ href: HOME_PATH, label: "Planes" }} />
      <div className="flex flex-col gap-8 px-4 pt-5">
        <Requests onShow={show} />
        <Friends onShow={show} onAdd={() => setAdding(true)} />
        <SentRequests />
        <TakesRequests />
        <Blocks />
      </div>
      <FriendLinkSheet open={adding} onOpenChange={setAdding} />
      {sheet}
    </>
  );
}
