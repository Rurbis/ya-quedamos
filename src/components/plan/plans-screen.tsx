"use client";

import { HandCoins, Plus, RotateCw } from "lucide-react";
import Link from "next/link";
import { useQuery } from "@/components/data/use-query";
import { AddExpenseMenu } from "@/components/expenses/add-expense-menu";
import { WaitingList } from "@/components/invitations/waiting-list";
import { ProfilePhoto } from "@/components/profile/profile-photo";
import { TopBar } from "@/components/shell/top-bar";
import { Button, ButtonLink } from "@/components/ui/button";
import { ListCard, ListRow } from "@/components/ui/list";
import { Pill } from "@/components/ui/pill";
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { Section } from "@/components/ui/section";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { formatMoney } from "@/lib/money/format-money";
import { planPath } from "@/lib/plans/plan-path";
import type { Plan } from "@/lib/plans/plans";
import { summarizePlans, type CurrencyTotal } from "@/lib/plans/summarize-plans";
import { planFacts } from "./plan-balance";
import { PlanCard } from "./plan-card";
import { plansQuery } from "./plan-queries";
import { SummaryCard } from "./summary-card";

const NEW_PLAN_PATH = "/planes/nuevo";

/** "Debes $640.00 en Depa", or "en 2 Planes". */
function describeOwing({ currency, owingMinor, owingIn }: CurrencyTotal): string {
  const [onlyPlan] = owingIn;
  const where = owingIn.length === 1 ? onlyPlan : `${owingIn.length} Planes`;
  return `Debes ${formatMoney(owingMinor, currency)} en ${where}`;
}

/** The big amount is what others owe, or what the person owes when nobody does. The rest are notes. */
function Summary({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const [main, ...others] = summarizePlans(plans);
  if (!main) return null;
  const notes = [
    ...(main.owedMinor > 0 && main.owingMinor > 0 ? [describeOwing(main)] : []),
    ...others.flatMap((total) => [
      ...(total.owedMinor > 0 ? [`Te deben ${formatMoney(total.owedMinor, total.currency)}`] : []),
      ...(total.owingMinor > 0 ? [describeOwing(total)] : []),
    ]),
  ];
  return (
    <SummaryCard
      amountMinor={main.owedMinor || -main.owingMinor}
      currency={main.currency}
      note={
        notes.length > 0
          ? notes.map((note) => (
              <Pill key={note} tone="onBrand" icon={<HandCoins />}>
                {note}
              </Pill>
            ))
          : null
      }
    />
  );
}

function OpenPlans({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  return (
    <ul className="grid gap-3 xs:grid-cols-2">
      {plans.map((plan, index) => (
        // The one with the latest news takes the whole width, and so does one left without a pair.
        <li key={plan.id} className="first:col-span-full last:even:col-span-full">
          <PlanCard
            compact={index > 0}
            href={planPath(plan.id)}
            id={plan.id}
            name={plan.name}
            emoji={plan.emoji}
            currency={plan.currency}
            {...planFacts(plan)}
          />
        </li>
      ))}
    </ul>
  );
}

function ArchivedPlans({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  return (
    <Section title="Archivados" description="Solo se pueden ver.">
      <ListCard>
        <ul className="divide-y divide-line">
          {plans.map(({ id, name, emoji, members }) => (
            <ListRow
              key={id}
              href={planPath(id)}
              leading={
                <span className="flex size-11 items-center justify-center rounded-full bg-panel text-[1.375rem]">
                  {emoji}
                </span>
              }
              title={name}
              description={members.length === 1 ? "1 persona" : `${members.length} personas`}
            />
          ))}
        </ul>
      </ListCard>
    </Section>
  );
}

function PlansBody({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const open = plans.filter(({ isArchived }) => !isArchived);
  const archived = plans.filter(({ isArchived }) => isArchived);
  return (
    <>
      <Summary plans={open} />
      <WaitingList plans={open} />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-6.5 pb-3.5">
        <h1 className="text-display text-ink">Tus Planes</h1>
        {open.length > 0 ? (
          <ButtonLink
            href={NEW_PLAN_PATH}
            size="sm"
            variant="secondary"
            icon={<Plus aria-hidden />}
          >
            Nuevo Plan
          </ButtonLink>
        ) : null}
      </div>
      {open.length > 0 ? (
        <OpenPlans plans={open} />
      ) : (
        <EmptyState
          ticket="calm"
          title={archived.length > 0 ? "No tienes Planes abiertos" : "Crea tu primer Plan"}
          description="Para un viaje, la casa, una salida o lo que compartan. Agrega a tus amigos y dividan los gastos."
          action={
            <ButtonLink href={NEW_PLAN_PATH} icon={<Plus aria-hidden />}>
              Nuevo Plan
            </ButtonLink>
          }
        />
      )}
      {archived.length > 0 ? (
        <div className="pt-8">
          <ArchivedPlans plans={archived} />
        </div>
      ) : null}
      {open.length > 0 ? <AddExpenseMenu plans={open} /> : null}
    </>
  );
}

function PlansContent() {
  const { data: plans, error } = useQuery(plansQuery);
  if (plans) return <PlansBody plans={plans} />;
  if (error !== undefined) {
    return (
      <>
        <h1 className="sr-only">Tus Planes</h1>
        <ErrorState
          title="No pudimos cargar tus Planes"
          description={describeError(error)}
          action={
            <Button
              variant="secondary"
              icon={<RotateCw aria-hidden />}
              onClick={() => void queryCache.load(plansQuery)}
            >
              Reintentar
            </Button>
          }
        />
      </>
    );
  }
  return (
    <>
      <Skeleton className="h-49 rounded-lg" />
      <div className="pt-6.5">
        <ListSkeleton label="Cargando tus Planes" />
      </div>
    </>
  );
}

export function PlansScreen() {
  return (
    <>
      <TopBar
        actions={
          <Link
            href="/ajustes"
            className="yq-press flex size-12 items-center justify-center rounded-full"
          >
            <span aria-hidden>
              <ProfilePhoto size="md" />
            </span>
            <span className="sr-only">Tu perfil</span>
          </Link>
        }
      />
      <div className="px-4">
        <PlansContent />
      </div>
    </>
  );
}
