"use client";

import { RotateCw } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { StepHeader } from "@/components/auth/auth-parts";
import { useQuery } from "@/components/data/use-query";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-error";
import { ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { useTask } from "@/components/ui/use-task";
import { HOME_PATH } from "@/lib/auth/return-path";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { requestToJoin, type Invitation } from "@/lib/invitations/invitations";
import { readInviteToken } from "@/lib/invitations/invite-link";
import { planPath } from "@/lib/plans/plan-path";
import { createClient } from "@/lib/supabase/client";
import { invitationQuery } from "./invitation-queries";

function Outcome({
  title,
  children,
  action,
}: Readonly<{ title: string; children: ReactNode; action?: ReactNode }>) {
  return (
    <div className="flex flex-col gap-5">
      <StepHeader title={title}>{children}</StepHeader>
      {action ?? (
        <ButtonLink href={HOME_PATH} block>
          Ir a tus Planes
        </ButtonLink>
      )}
    </div>
  );
}

/** The same words whatever the reason: they must not tell whether the Plan exists. */
function DeadLink() {
  return (
    <Outcome title="Este link ya no sirve">
      Puede estar incompleto, haber vencido o haberse cancelado. Pídele uno nuevo a quien te invitó.
    </Outcome>
  );
}

function OpenInvitation({
  token,
  invitation: { emoji, planName, invitedBy },
}: Readonly<{ token: string; invitation: Invitation }>) {
  const { displayName } = useAccount().account.profile;
  const task = useTask();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          aria-hidden
          className="flex size-18 items-center justify-center rounded-full bg-brand-tint text-[2.25rem]"
        >
          {emoji}
        </span>
        <p className="text-body text-ink-muted">{invitedBy} te invita a</p>
        <h1 className="text-title text-balance wrap-anywhere text-ink">{planName}</h1>
      </div>
      <p className="text-center text-body text-pretty text-ink-muted">
        Un admin del Plan te tiene que aceptar. Verá tu nombre, <b>{displayName}</b>, y tu foto.
      </p>
      <FormError>{task.error}</FormError>
      <Button
        block
        loading={task.busy}
        onClick={() =>
          void task.run(async () => {
            await requestToJoin(createClient(), token);
            await queryCache.refresh();
          })
        }
      >
        Solicitar unirme
      </Button>
    </div>
  );
}

function InvitationSteps({ token }: Readonly<{ token: string }>) {
  const query = invitationQuery(token);
  const { data: invitation, error } = useQuery(query);

  if (invitation === null) return <DeadLink />;
  if (invitation === undefined) {
    if (error === undefined) return <ListSkeleton rows={2} label="Abriendo la invitación" />;
    return (
      <ErrorState
        title="No pudimos abrir la invitación"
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

  const { state, planId, planName, invitedBy } = invitation;
  if (state === "pending") {
    return (
      <Outcome title="Listo, ya pediste unirte">
        En cuanto un admin te acepte te avisamos, y <b>{planName}</b> aparece en tus Planes. Puedes
        decirle a {invitedBy} que ya pediste entrar.
      </Outcome>
    );
  }
  if (state === "rejected") {
    return (
      <Outcome title="No te aceptaron en el Plan">
        Si crees que fue un error, habla con {invitedBy} y pídele un link nuevo.
      </Outcome>
    );
  }
  if (state === "member" && planId) {
    return (
      <Outcome
        title="Ya estás en el Plan"
        action={
          <ButtonLink href={planPath(planId)} block>
            Abrir el Plan
          </ButtonLink>
        }
      >
        Eres parte de <b>{planName}</b>.
      </Outcome>
    );
  }
  return <OpenInvitation token={token} invitation={invitation} />;
}

/** What somebody sees when they open a link to join a Plan. The address says which one. */
export function JoinScreen() {
  const token = readInviteToken(usePathname());
  return token ? <InvitationSteps key={token} token={token} /> : <DeadLink />;
}
