"use client";

import { BellRing, MessageCircle } from "lucide-react";
import { useQuery } from "@/components/data/use-query";
import { usePlan } from "@/components/plan/plan-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { useTask } from "@/components/ui/use-task";
import { queryCache, type Query } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import {
  describeNextReminder,
  loadMyReminders,
  nextReminder,
  remindDebt,
  whatsappLink,
  type Reminder,
} from "@/lib/notifications/reminders";
import { planPath } from "@/lib/plans/plan-path";
import type { Member } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";

const remindersQuery = (planId: string, myMemberId: string): Query<Reminder[]> => ({
  key: `reminders:${planId}`,
  load: () => loadMyReminders(createClient(), planId, myMemberId),
});

/**
 * Under a debt in my favor: "Recordar" sends a notice to whoever owes, once every 24 hours, and only to
 * someone with an account; "Por WhatsApp" opens WhatsApp with the message written, for anyone.
 */
export function DebtReminder({
  debtor,
  amountMinor,
}: Readonly<{ debtor: Member; amountMinor: number }>) {
  const plan = usePlan();
  const query = remindersQuery(plan.id, plan.me.id);
  const { data: reminders } = useQuery(query);
  const task = useTask();
  const hasAccount = debtor.userId !== null;
  const next = reminders ? nextReminder(reminders, debtor.id) : null;

  function remind() {
    void task.run(async () => {
      try {
        await remindDebt(createClient(), plan.id, debtor.id);
        toast(`Le avisamos a ${debtor.name}`);
      } catch (failure) {
        toast.error(describeError(failure));
      } finally {
        // Sent or refused, the list says when it opens again.
        await queryCache.load(query, { restart: true });
      }
    });
  }

  const whatsapp = whatsappLink({
    debtorName: debtor.name,
    amountMinor,
    currency: plan.currency,
    planName: plan.name,
    planEmoji: plan.emoji,
    link: hasAccount ? `${window.location.origin}${planPath(plan.id)}?ver=saldos` : undefined,
  });

  return (
    <>
      {hasAccount && next ? (
        <p className="basis-full text-caption text-ink-muted">{describeNextReminder(next)}</p>
      ) : null}
      {hasAccount && !next ? (
        <Button
          size="sm"
          variant="secondary"
          icon={<BellRing aria-hidden />}
          loading={task.busy}
          disabled={reminders === undefined}
          aria-label={`Recordar a ${debtor.name}`}
          onClick={remind}
        >
          Recordar
        </Button>
      ) : null}
      <ButtonLink
        size="sm"
        variant="secondary"
        icon={<MessageCircle aria-hidden />}
        href={whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Recordar a ${debtor.name} por WhatsApp`}
      >
        Por WhatsApp
      </ButtonLink>
    </>
  );
}
