"use client";

import { Check, CircleAlert, CircleCheck, Clock } from "lucide-react";
import { useId, useRef, useState, type SubmitEvent } from "react";
import { MemberAvatar } from "@/components/plan/plan-members";
import { usePhotoUrls } from "@/components/profile/profile-photo";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { AmountEntry } from "@/components/ui/field";
import { FormError } from "@/components/ui/form-error";
import { ListRow } from "@/components/ui/list";
import { toast } from "@/components/ui/toaster";
import type { LayerState } from "@/components/ui/use-modal-dialog";
import { useTask } from "@/components/ui/use-task";
import { queryCache } from "@/lib/data/query-cache";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import { countedMembers, type Plan } from "@/lib/plans/plans";
import {
  describeEffect,
  describeOutcome,
  describeTotal,
} from "@/lib/settlements/describe-settlement";
import {
  answersFor,
  readSettlementDraft,
  withSide,
  type SettlementDraft,
  type SettlementReading,
} from "@/lib/settlements/settle-plan";
import { recordSettlement } from "@/lib/settlements/settlements";
import { createClient } from "@/lib/supabase/client";

const AMOUNT_PROBLEMS: Record<NonNullable<SettlementReading["problem"]>, string> = {
  missing: "Escribe cuánto fue, por ejemplo 150.50",
  unreadable: "Ese monto no se entiende. Escríbelo así: 1,250.50",
  too_large: "Es demasiado: el máximo son mil millones",
};

type Side = "fromId" | "toId";

type SideSheetProps = LayerState & {
  title: string;
  plan: Plan;
  chosenId: string;
  onChoose: (memberId: string) => void;
};

/** Who is on one side of the payment, with how each one stands. */
function SideSheet({
  open,
  onOpenChange,
  title,
  plan,
  chosenId,
  onChoose,
}: Readonly<SideSheetProps>) {
  const members = countedMembers(plan);
  const photos = usePhotoUrls(members.map(({ photoPath }) => photoPath));
  const crowd = crowdOf(plan);
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <ul className="divide-y divide-line">
        {members.map((member) => (
          <ListRow
            key={member.id}
            leading={<MemberAvatar member={member} photos={photos} />}
            title={nameOf(crowd, member.id)}
            description={describeTotal(
              member.id === plan.me.id,
              member.balanceMinor,
              plan.currency,
            )}
            trailing={
              member.id === chosenId ? (
                <>
                  <Check aria-hidden className="size-5 text-brand-ink" />
                  <span className="sr-only">Elegido</span>
                </>
              ) : null
            }
            onSelect={() => {
              onChoose(member.id);
              onOpenChange(false);
            }}
          />
        ))}
      </ul>
    </Sheet>
  );
}

type SettlementSheetProps = LayerState & {
  plan: Plan;
  initial: SettlementDraft;
  onSaved: () => void;
};

/**
 * Writes down a payment between two people. What was typed lives as long as this component: give it
 * another `key` to start over.
 */
export function SettlementSheet({
  open,
  onOpenChange,
  plan,
  initial,
  onSaved,
}: Readonly<SettlementSheetProps>) {
  const { currency } = plan;
  const formId = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const task = useTask();
  const [id] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState(initial);
  const [tried, setTried] = useState(false);
  const [choosing, setChoosing] = useState<Side | null>(null);
  const crowd = crowdOf(plan);
  const photos = usePhotoUrls(plan.members.map(({ photoPath }) => photoPath));

  const reading = readSettlementDraft(plan, draft);
  const { amountText, amountMinor, problem, waiting } = reading;
  const shownProblem = problem !== null && (tried || problem !== "missing") ? problem : null;
  const countsNow = answersFor(plan, draft.toId);
  // With the amount already there, the keyboard would only cover the rest.
  const [needsAmount] = useState(problem === "missing");

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (task.busy) return;
    setTried(true);
    if (amountMinor === null) {
      amountRef.current?.focus();
      return;
    }
    void task.run(async () => {
      const { fromId, toId } = draft;
      const counts = await recordSettlement(createClient(), plan.id, {
        id,
        fromId,
        toId,
        amountMinor,
      });
      await queryCache.refresh();
      onOpenChange(false);
      toast("Pago registrado", {
        description: counts ? "Ya cuenta en los saldos." : describeOutcome(plan, toId),
      });
      onSaved();
    });
  }

  const sideRow = (side: Side, you: string, they: string, hint: string) => {
    const member = plan.members.find((person) => person.id === draft[side]);
    return (
      <ListRow
        wrap
        leading={member ? <MemberAvatar member={member} photos={photos} /> : null}
        title={draft[side] === plan.me.id ? you : `${they} ${nameOf(crowd, draft[side])}`}
        description={hint}
        onSelect={() => setChoosing(side)}
      />
    );
  };

  const sideState = (side: Side) => ({
    open: choosing === side,
    onOpenChange: (isOpen: boolean) =>
      setChoosing((current) => (isOpen ? side : current === side ? null : current)),
    plan,
    chosenId: draft[side],
    onChoose: (memberId: string) => setDraft((current) => withSide(plan, current, side, memberId)),
  });

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title="Registrar pago"
        footer={
          <div className="flex flex-col gap-2.5">
            <FormError>{task.error}</FormError>
            <Button block type="submit" form={formId} loading={task.busy}>
              Guardar pago
            </Button>
          </div>
        }
      >
        <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-5">
          <AmountEntry
            ref={amountRef}
            data-autofocus={needsAmount ? "" : undefined}
            label="Monto del pago"
            currency={currency}
            maxLength={16}
            value={amountText}
            onChange={(event) => {
              const amount = event.target.value;
              setDraft((current) => ({ ...current, amount }));
            }}
            help={shownProblem ? undefined : describeEffect(crowd, draft, reading, currency)}
            error={shownProblem ? AMOUNT_PROBLEMS[shownProblem] : undefined}
          />
          <ul className="divide-y divide-line border-y border-line">
            {sideRow("fromId", "Pagaste tú", "Pagó", "Cambiar quién pagó")}
            {sideRow("toId", "Recibiste tú", "Recibió", "Cambiar quién recibió")}
          </ul>
          {waiting ? (
            <p className="flex items-start gap-2 text-body-sm text-warning">
              <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0">
                Entre estas dos personas ya hay un pago de{" "}
                {formatMoney(waiting.amountMinor, currency)} por confirmar. Guarda este solo si es
                otro.
              </span>
            </p>
          ) : null}
          <p
            aria-live="polite"
            className="flex items-start gap-2 text-body-sm text-ink-muted [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0"
          >
            {countsNow ? <CircleCheck aria-hidden /> : <Clock aria-hidden />}
            <span className="min-w-0">
              {describeOutcome(plan, draft.toId)} La app no mueve dinero: solo lo anota.
            </span>
          </p>
        </form>
      </Sheet>
      <SideSheet {...sideState("fromId")} title="¿Quién pagó?" />
      <SideSheet {...sideState("toId")} title="¿Quién recibió?" />
    </>
  );
}
