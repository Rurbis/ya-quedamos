"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { ListCard, ListRow } from "@/components/ui/list";
import { RadioList } from "@/components/ui/radio-list";
import { Section } from "@/components/ui/section";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { describeLinkUsed } from "@/lib/invitations/describe-invite";
import { approveJoinRequest, rejectJoinRequest } from "@/lib/invitations/invitations";
import { currentMembers, type JoinRequest } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";

const SOMEBODY_NEW = "new";

/** Somebody may have decided it already, or cancelled it: leave the new list ready behind the sheet. */
async function decide(change: Promise<unknown>) {
  try {
    await change;
  } catch (cause) {
    void queryCache.refresh();
    throw cause;
  }
}

type DecisionProps = { request: JoinRequest; photoUrl?: string; onDone: () => void };

function Decision({ request, photoUrl, onDone }: Readonly<DecisionProps>) {
  const plan = usePlan();
  const [place, setPlace] = useState(SOMEBODY_NEW);
  const approval = useTask();
  const rejection = useTask();
  const { name, wasMember } = request;
  const linkUsed = describeLinkUsed(request.link);
  const withoutAccount = currentMembers(plan).filter(({ userId }) => userId === null);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3.5">
        <Avatar size="lg" name={name} colorIndex={plan.members.length} photoUrl={photoUrl} />
        <p className="min-w-0 flex-1 text-body text-ink">
          {wasMember
            ? "Ya estuvo en este Plan. Si entra, recupera su lugar."
            : "Si entra, verá todos los gastos. ¿Tienes duda de quién es? Pregúntale antes."}
        </p>
      </div>
      {linkUsed ? <p className="text-body-sm wrap-anywhere text-ink-muted">{linkUsed}</p> : null}
      {!wasMember && withoutAccount.length > 0 ? (
        <RadioList
          legend="¿Es alguien que ya agregaste?"
          help="Si lo es, se queda con su lugar y sus gastos."
          value={place}
          onValueChange={setPlace}
          options={[
            { value: SOMEBODY_NEW, label: "No, es alguien nuevo" },
            ...withoutAccount.map((member) => ({
              value: member.id,
              label: `Sí, es ${member.name}`,
              leading: <Avatar name={member.name} colorIndex={member.position} pending />,
            })),
          ]}
        />
      ) : null}
      <FormError>{approval.error ?? rejection.error}</FormError>
      <div className="flex flex-col gap-2.5">
        <Button
          block
          loading={approval.busy}
          disabled={rejection.busy}
          onClick={() =>
            void approval.run(async () => {
              const claimed = place === SOMEBODY_NEW ? undefined : place;
              await decide(approveJoinRequest(createClient(), plan.id, request.id, claimed));
              await queryCache.refresh();
              onDone();
              toast(`${name} ya está en el Plan`);
            })
          }
        >
          Aceptar
        </Button>
        <Button
          variant="secondary"
          block
          loading={rejection.busy}
          disabled={approval.busy}
          onClick={() =>
            void rejection.run(async () => {
              await decide(rejectJoinRequest(createClient(), plan.id, request.id));
              await queryCache.refresh();
              onDone();
              toast(`${name} no entró al Plan`);
            })
          }
        >
          Rechazar
        </Button>
      </div>
    </div>
  );
}

/**
 * Who opened a link and waits for an admin, and the sheet to answer them. It keeps the request itself,
 * not its id: the Plan can be asked for again while the sheet is open, and if the request is gone by then
 * the sheet has to stay to say so.
 */
export function useJoinRequests() {
  const { joinRequests } = usePlan();
  const photos = usePhotoUrls(joinRequests.map(({ photoPath }) => photoPath));
  const [chosen, setChosen] = useState<JoinRequest | null>(null);
  const photoOf = ({ photoPath }: JoinRequest) => (photoPath ? photos[photoPath] : undefined);

  return {
    joinRequests,
    photoOf,
    choose: setChosen,
    sheet: (
      <Sheet
        open={chosen !== null}
        onOpenChange={() => setChosen(null)}
        title={chosen ? `${chosen.name} quiere unirse` : ""}
      >
        {chosen ? (
          <Decision
            key={chosen.id}
            request={chosen}
            photoUrl={photoOf(chosen)}
            onDone={() => setChosen(null)}
          />
        ) : null}
      </Sheet>
    ),
  };
}

/** The list of them in Ajustes del Plan. Nothing when nobody waits. */
export function JoinRequests() {
  const { members } = usePlan();
  const { joinRequests, photoOf, choose, sheet } = useJoinRequests();

  return (
    <>
      {joinRequests.length > 0 ? (
        <Section title="Quieren unirse">
          <ListCard>
            <ul className="divide-y divide-line">
              {joinRequests.map((request) => (
                <ListRow
                  key={request.id}
                  leading={
                    <Avatar
                      name={request.name}
                      colorIndex={members.length}
                      photoUrl={photoOf(request)}
                    />
                  }
                  title={request.name}
                  description={
                    request.wasMember ? "Ya estuvo en este Plan" : "Toca para aceptar o rechazar"
                  }
                  trailing={
                    <ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />
                  }
                  onSelect={() => choose(request)}
                />
              ))}
            </ul>
          </ListCard>
        </Section>
      ) : null}
      {sheet}
    </>
  );
}
