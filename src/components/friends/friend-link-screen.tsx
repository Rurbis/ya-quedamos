"use client";

import { RotateCw, UserPlus } from "lucide-react";
import { usePathname } from "next/navigation";
import { Outcome } from "@/components/auth/auth-parts";
import { useQuery } from "@/components/data/use-query";
import { usePhotoUrl } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { FRIENDS_PATH, readFriendCode } from "@/lib/friends/friend-link";
import { askByFriendCode, type FriendCard } from "@/lib/friends/friends";
import { createClient } from "@/lib/supabase/client";
import { friendCodeQuery } from "./friend-queries";

const toFriends = (
  <ButtonLink href={FRIENDS_PATH} block>
    Ir a Amigos
  </ButtonLink>
);

/** The same words whatever the reason: they must not tell whether it was somebody's (SPEC-friends §3). */
function DeadLink() {
  return (
    <Outcome title="Este link no sirve">
      Puede estar incompleto o haber cambiado. Pídele otro a quien te lo mandó.
    </Outcome>
  );
}

/** Nobody has asked yet, or the other person did and this one says yes. */
function AddFriend({ code, card }: Readonly<{ code: string; card: FriendCard }>) {
  const { name, photoPath, state } = card;
  const photoUrl = usePhotoUrl(photoPath);
  const task = useTask();
  const hasAsked = state === "received";
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <Avatar size="xl" name={name} colorIndex={0} photoUrl={photoUrl} />
        <h1 className="text-title text-balance wrap-anywhere text-ink">
          {hasAsked ? `${name} quiere ser parte de tus amigos` : `Agrega a ${name}`}
        </h1>
        <p className="text-body text-pretty text-ink-muted">
          {hasAsked
            ? "Ya te había mandado una solicitud. Si la aceptas, se podrán invitar a sus Planes con un toque."
            : "Cuando acepte tu solicitud, se podrán invitar a sus Planes con un toque. Verá tu nombre y tu foto."}
        </p>
      </div>
      <FormError>{task.error}</FormError>
      <Button
        block
        icon={hasAsked ? undefined : <UserPlus aria-hidden />}
        loading={task.busy}
        onClick={() =>
          void task.run(async () => {
            await askByFriendCode(createClient(), code);
            await queryCache.refresh();
          })
        }
      >
        {hasAsked ? "Aceptar" : "Agregar a mis amigos"}
      </Button>
    </div>
  );
}

function FriendLinkSteps({ code }: Readonly<{ code: string }>) {
  const query = friendCodeQuery(code);
  const { data: card, error } = useQuery(query);

  if (card === null) return <DeadLink />;
  if (card === undefined) {
    if (error === undefined) return <ListSkeleton rows={2} label="Abriendo el link" />;
    return (
      <ErrorState
        title="No pudimos abrir el link"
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

  const { name, state } = card;
  switch (state) {
    case "self":
      return (
        <Outcome title="Este es tu link" action={toFriends}>
          Mándalo a quien quieras agregar, o enséñale tu código QR desde Amigos.
        </Outcome>
      );
    case "sent":
      return (
        <Outcome title="Solicitud enviada" action={toFriends}>
          En cuanto <b>{name}</b> la acepte te avisamos.
        </Outcome>
      );
    case "friends":
      return (
        <Outcome title="Ya son amigos" action={toFriends}>
          <b>{name}</b> y tú ya se pueden invitar a sus Planes sin mandar links.
        </Outcome>
      );
    case "blocked":
      return (
        <Outcome title={`Bloqueaste a ${name}`} action={toFriends}>
          Para agregar a esta persona, primero desbloquéala en Amigos.
        </Outcome>
      );
    default:
      return <AddFriend code={code} card={card} />;
  }
}

/** What somebody sees when they open the link of a person. The address says whose it is. */
export function FriendLinkScreen() {
  const code = readFriendCode(usePathname());
  return code ? <FriendLinkSteps key={code} code={code} /> : <DeadLink />;
}
