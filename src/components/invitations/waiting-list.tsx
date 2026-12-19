"use client";

import { ChevronRight, UserPlus } from "lucide-react";
import { useQuery } from "@/components/data/use-query";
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
import { ownJoinRequestsQuery } from "./invitation-queries";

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
 * What waits for an answer, on top of "Tus Planes": people who want to join the Plans one is admin of,
 * and the Plans where one waits to be let in. Nothing when there is nothing.
 */
export function WaitingList({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const { data: ownRequests = [] } = useQuery(ownJoinRequestsQuery);
  const asked = plans.filter(({ joinRequests }) => joinRequests.length > 0);
  if (asked.length + ownRequests.length === 0) return null;

  return (
    <section aria-label="En espera" className="pt-3.5">
      <ListCard>
        <ul className="divide-y divide-line">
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
