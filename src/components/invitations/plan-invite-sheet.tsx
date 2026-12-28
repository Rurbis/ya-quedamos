"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { usePhotoUrl } from "@/components/profile/profile-photo";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-error";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { answerPlanInvite, type PlanInvite } from "@/lib/invitations/person-invites";
import { planPath } from "@/lib/plans/plan-path";
import { createClient } from "@/lib/supabase/client";

/** What it means to say yes. */
function describeJoining({ claims, wasMember }: PlanInvite): string {
  if (wasMember) return "Ya estuviste en este Plan. Al unirte recuperas tu lugar, con tus cuentas.";
  if (claims) {
    return `En el Plan ya te habían agregado como ${claims}. Al unirte te quedas con ese lugar, sus gastos y su saldo.`;
  }
  return "Al unirte verás todos los gastos del Plan, y sus miembros verán tu nombre y tu foto.";
}

function Answer({ invite, onDone }: Readonly<{ invite: PlanInvite; onDone: () => void }>) {
  const router = useRouter();
  const photoUrl = usePhotoUrl(invite.photoPath);
  const joining = useTask();
  const declining = useTask();

  /** It may be gone already: leave the new list ready behind the sheet. */
  async function answer(accept: boolean) {
    try {
      return await answerPlanInvite(createClient(), invite.id, accept);
    } finally {
      void queryCache.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          aria-hidden
          className="flex size-18 items-center justify-center rounded-full bg-brand-tint text-[2.25rem]"
        >
          {invite.emoji}
        </span>
        <p className="text-title text-balance wrap-anywhere text-ink">{invite.planName}</p>
        <p className="flex items-center gap-2 text-body text-ink-muted">
          <span aria-hidden className="flex max-xs:hidden">
            <Avatar size="sm" name={invite.invitedBy} colorIndex={0} photoUrl={photoUrl} />
          </span>
          <span className="wrap-anywhere">Te invita {invite.invitedBy}</span>
        </p>
      </div>
      <p className="text-center text-body text-pretty text-ink-muted">{describeJoining(invite)}</p>
      <FormError>{joining.error ?? declining.error}</FormError>
      <div className="flex flex-col gap-2.5">
        <Button
          block
          loading={joining.busy}
          disabled={declining.busy}
          onClick={() =>
            void joining.run(async () => {
              const planId = await answer(true);
              toast(`Ya estás en ${invite.planName}`);
              if (planId === null) return onDone();
              router.push(planPath(planId));
              return "leaving";
            })
          }
        >
          Unirme
        </Button>
        <Button
          variant="secondary"
          block
          loading={declining.busy}
          disabled={joining.busy}
          onClick={() =>
            void declining.run(async () => {
              await answer(false);
              onDone();
              toast(`No te uniste a ${invite.planName}`);
            })
          }
        >
          No, gracias
        </Button>
      </div>
    </div>
  );
}

/**
 * The sheet to answer an invitation to a Plan. It keeps the invitation itself, not its id: the list can
 * be asked for again while the sheet is open, and if it is gone by then the sheet has to stay to say so.
 */
export function usePlanInviteSheet() {
  const [invite, setInvite] = useState<PlanInvite | null>(null);
  const [open, setOpen] = useState(false);
  return {
    show(chosen: PlanInvite) {
      setInvite(chosen);
      setOpen(true);
    },
    sheet: (
      <Sheet open={open} onOpenChange={setOpen} title="Te invitaron a un Plan">
        {invite ? <Answer key={invite.id} invite={invite} onDone={() => setOpen(false)} /> : null}
      </Sheet>
    ),
  };
}
