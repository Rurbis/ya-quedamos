"use client";

import { ChevronRight, UserPlus } from "lucide-react";
import { useQuery } from "@/components/data/use-query";
import { PlanEmoji } from "@/components/plan/plan-emoji";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ListCard, ListRow, RowIcon } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { cancelJoinRequest, type OwnJoinRequest } from "@/lib/invitations/invitations";
import { planPath } from "@/lib/plans/plan-path";
import type { Plan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import type { PlanInvite } from "@/lib/invitations/person-invites";
import { ownJoinRequestsQuery, planInvitesQuery } from "./invitation-queries";
import { usePlanInviteSheet } from "./plan-invite-sheet";

function OwnRequest({ request }: Readonly<{ request: OwnJoinRequest }>) {
  const task = useTask();
  return (
    <>
      <ListRow
        leading={
          <span
            aria-hidden
            className="flex size-11 items-center justify-center rounded-full bg-brand-tint text-[1.375rem]"
          >
            {request.emoji}
          </span>
        }
        title={request.planName}
        description="Falta que te acepten"
        trailing={
          <Button
            size="sm"
            variant="quiet"
            aria-label={`Cancelar la solicitud para ${request.planName}`}
            loading={task.busy}
            onClick={() =>
              void task.run(async () => {
                await cancelJoinRequest(createClient(), request.id);
                await queryCache.refresh();
                toast("Cancelaste tu solicitud");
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

/**
 * What waits for an answer, on top of "Tus Planes": the Plans one is invited to, people who want to join
 * the Plans one is admin of, and the Plans where one waits to be let in. Nothing when there is nothing.
 */
export function WaitingList({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const { show, sheet } = usePlanInviteSheet();
  return (
    <>
      <Waiting plans={plans} onOpenInvite={show} />
      {/* Out of the list: the invitation can be gone while it is open, and then it has to say so. */}
      {sheet}
    </>
  );
}

function Waiting({
  plans,
  onOpenInvite,
}: Readonly<{ plans: readonly Plan[]; onOpenInvite: (invite: PlanInvite) => void }>) {
  const { data: ownRequests = [] } = useQuery(ownJoinRequestsQuery);
  const { data: invites = [] } = useQuery(planInvitesQuery);
  const asked = plans.filter(({ joinRequests }) => joinRequests.length > 0);
  if (asked.length + ownRequests.length + invites.length === 0) return null;

  return (
    <section aria-label="En espera" className="pt-3.5">
      <ListCard>
        <ul className="divide-y divide-line">
          {invites.map((invite) => (
            <ListRow
              key={invite.id}
              wrap
              leading={<PlanEmoji>{invite.emoji}</PlanEmoji>}
              title={`${invite.invitedBy} te invitó a ${invite.planName}`}
              description="Ver invitación"
              trailing={
                <ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />
              }
              onSelect={() => onOpenInvite(invite)}
            />
          ))}
          {asked.map(({ id, name, joinRequests }) => (
            <ListRow
              key={id}
              href={planPath(id)}
              leading={
                <RowIcon>
                  <UserPlus />
                </RowIcon>
              }
              title={
                joinRequests.length === 1
                  ? joinRequests[0]?.name
                  : `${joinRequests.length} personas`
              }
              description={`${joinRequests.length === 1 ? "Quiere" : "Quieren"} unirse a ${name}`}
              trailing={
                <ChevronRight aria-hidden className="size-5 text-ink-muted max-xs:hidden" />
              }
            />
          ))}
          {ownRequests.map((request) => (
            <OwnRequest key={request.id} request={request} />
          ))}
        </ul>
      </ListCard>
    </section>
  );
}
