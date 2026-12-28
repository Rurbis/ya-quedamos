"use client";

import { HandCoins, Plus, RotateCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { AddExpenseMenu } from "@/components/expenses/add-expense-menu";
import { WaitingList } from "@/components/invitations/waiting-list";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { Button, ButtonLink } from "@/components/ui/button";
import { ListCard, ListRow } from "@/components/ui/list";
import { Pill } from "@/components/ui/pill";
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { Tabs } from "@/components/ui/tabs";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { formatMoney } from "@/lib/money/format-money";
import { planPath } from "@/lib/plans/plan-path";
import {
  PLAN_SECTIONS,
  readSection,
  sectionOf,
  sectionPath,
  type PlanSection,
} from "@/lib/plans/plan-section";
import type { Plan } from "@/lib/plans/plans";
import { summarizePlans, type CurrencyTotal } from "@/lib/plans/summarize-plans";
import { TRASH_DAYS } from "@/lib/plans/trash";
import { PlanEmoji } from "./plan-emoji";
import { PlanOrderControl, usePlanOrder } from "./plan-order-control";
import { plansQuery } from "./plan-queries";
import { PlanStack } from "./plan-stack";
import { PlanTrash } from "./plan-trash";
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

/** The title of a section, with a button next to it. */
function SectionTitle({ children, action }: Readonly<{ children: string; action?: ReactNode }>) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <h1 className="text-display text-ink">{children}</h1>
      {action}
    </div>
  );
}

type Ordered = Readonly<{ plans: readonly Plan[]; ordering: ReturnType<typeof usePlanOrder> }>;

/** With one Plan there is nothing to put in order. */
function OrderOf({ plans, ordering }: Ordered) {
  if (plans.length < 2) return null;
  return (
    <div>
      <PlanOrderControl order={ordering.order} onChoose={ordering.choose} />
    </div>
  );
}

/** What to say when no Plan is open: nothing yet, all of them settled, or all of them put away. */
function describeNoneOpen(settled: number, others: number) {
  if (settled > 0) {
    return {
      ticket: "settled",
      title: "Ya quedaron en todos tus Planes",
      description: "Nadie debe nada. Los encuentras arriba, en Ya quedaron.",
    } as const;
  }
  return {
    ticket: "calm",
    title: others > 0 ? "No tienes Planes abiertos" : "Crea tu primer Plan",
    description:
      "Para un viaje, la casa, una salida o lo que compartan. Agrega a tus amigos y dividan los gastos.",
  } as const;
}

type OpenPlansProps = Ordered &
  Readonly<{
    /** Those where everybody is even. Somebody can still ask to join them. */
    settled: readonly Plan[];
    /** How many are archived or in the trash. */
    others: number;
  }>;

function OpenPlans({ plans, settled, others, ordering }: OpenPlansProps) {
  const active = [...plans, ...settled];
  const newPlan = (
    <ButtonLink href={NEW_PLAN_PATH} size="sm" variant="secondary" icon={<Plus aria-hidden />}>
      Nuevo Plan
    </ButtonLink>
  );
  return (
    <>
      <Summary plans={active} />
      <WaitingList plans={active} />
      <div className="pt-6.5 pb-3.5">
        <SectionTitle action={plans.length > 0 ? newPlan : null}>Tus Planes</SectionTitle>
        <OrderOf plans={plans} ordering={ordering} />
      </div>
      {plans.length > 0 ? (
        <PlanStack plans={ordering.sort(plans)} />
      ) : (
        <EmptyState
          {...describeNoneOpen(settled.length, others)}
          action={
            <ButtonLink href={NEW_PLAN_PATH} icon={<Plus aria-hidden />}>
              Nuevo Plan
            </ButtonLink>
          }
        />
      )}
    </>
  );
}

/** How much there is over these cards, in rem: less than in "Tus Planes", which has the summary. */
const ABOVE_SETTLED = 14.25;

function SettledPlans({ plans, ordering }: Ordered) {
  return (
    <div className="flex flex-col gap-3 pt-3">
      <SectionTitle>Ya quedaron</SectionTitle>
      {plans.length > 0 ? (
        <>
          <p className="text-body-sm text-pretty text-ink-muted">
            Nadie debe nada. Con otro gasto, el Plan regresa a Tus Planes.
          </p>
          <OrderOf plans={plans} ordering={ordering} />
          <PlanStack plans={ordering.sort(plans)} above={ABOVE_SETTLED} />
        </>
      ) : (
        <EmptyState
          ticket="calm"
          title="Aquí van los que ya quedaron"
          description="Cuando nadie deba nada en un Plan, se pasa solo a esta sección. Con otro gasto, regresa a Tus Planes."
        />
      )}
    </div>
  );
}

function ArchivedPlans({ plans, ordering }: Ordered) {
  return (
    <div className="flex flex-col gap-3 pt-3">
      <SectionTitle>Archivados</SectionTitle>
      {plans.length > 0 ? (
        <>
          <p className="text-body-sm text-ink-muted">
            Se pueden ver, pero no cambiar. Un admin los puede reabrir.
          </p>
          <OrderOf plans={plans} ordering={ordering} />
          <ListCard>
            <ul className="divide-y divide-line">
              {ordering.sort(plans).map(({ id, name, emoji, members }) => (
                <ListRow
                  key={id}
                  href={planPath(id)}
                  prefetch={false}
                  leading={<PlanEmoji>{emoji}</PlanEmoji>}
                  title={name}
                  description={members.length === 1 ? "1 persona" : `${members.length} personas`}
                />
              ))}
            </ul>
          </ListCard>
        </>
      ) : (
        <EmptyState
          ticket="calm"
          title="Nada archivado"
          description="Cuando un Plan termine, archívalo desde sus ajustes. Aquí se queda guardado con todas sus cuentas."
        />
      )}
    </div>
  );
}

function TrashedPlans({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  return (
    <div className="flex flex-col gap-3 pt-3">
      <SectionTitle>Papelera</SectionTitle>
      {plans.length > 0 ? (
        <>
          <p className="text-body-sm text-ink-muted">
            {`Un Plan eliminado se queda aquí ${TRASH_DAYS} días y después se borra para siempre.`}
          </p>
          <PlanTrash plans={plans} />
        </>
      ) : (
        <EmptyState
          ticket="settled"
          title="La papelera está vacía"
          description={`Si eliminas un Plan, se queda aquí ${TRASH_DAYS} días por si lo quieres recuperar.`}
        />
      )}
    </div>
  );
}

const SECTION_LABELS: Record<PlanSection, string> = {
  open: "Tus Planes",
  settled: "Ya quedaron",
  archived: "Archivados",
  trash: "Papelera",
};

/** The open section stays in the address, so reloading or coming back to it shows the same one. */
function useSection() {
  const wanted = readSection(useSearchParams().get("ver"));
  const [section, setSection] = useState(wanted);
  const [lastWanted, setLastWanted] = useState(wanted);
  // The address can also change by itself: "Planes" in the bar goes back to the first section.
  if (wanted !== lastWanted) {
    setLastWanted(wanted);
    setSection(wanted);
  }
  function show(id: string) {
    const next = PLAN_SECTIONS.find((known) => known === id) ?? "open";
    setSection(next);
    window.history.replaceState(null, "", sectionPath(next));
  }
  return [section, show] as const;
}

function PlansBody({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const [section, show] = useSection();
  const ordering = usePlanOrder();
  const inSection = (wanted: PlanSection) => plans.filter((plan) => sectionOf(plan) === wanted);
  const active = plans.filter(({ isReadOnly }) => !isReadOnly);

  // Only the section that shows is drawn: each one can have hundreds of Plans.
  const content: Record<PlanSection, () => ReactNode> = {
    open: () => (
      <OpenPlans
        plans={inSection("open")}
        settled={inSection("settled")}
        others={plans.length - active.length}
        ordering={ordering}
      />
    ),
    settled: () => <SettledPlans plans={inSection("settled")} ordering={ordering} />,
    archived: () => <ArchivedPlans plans={inSection("archived")} ordering={ordering} />,
    trash: () => <TrashedPlans plans={inSection("trash")} />,
  };
  return (
    <>
      <Tabs
        // To the bottom of the screen: an empty section can also be slid from anywhere.
        className="min-h-[calc(100svh-13rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]"
        label="Secciones de tus Planes"
        value={section}
        onValueChange={show}
        tabs={PLAN_SECTIONS.map((id) => ({
          id,
          label: SECTION_LABELS[id],
          content: id === section ? content[id]() : null,
        }))}
      />
      {active.length > 0 ? <AddExpenseMenu plans={active} /> : null}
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
      <Skeleton className="mb-3.5 h-13 rounded-full" />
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
      <AppTopBar />
      <div className="px-4 pt-2">
        <PlansContent />
      </div>
    </>
  );
}
