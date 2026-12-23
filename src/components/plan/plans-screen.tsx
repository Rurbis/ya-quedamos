"use client";

import { HandCoins, Plus, RotateCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { AddExpenseMenu } from "@/components/expenses/add-expense-menu";
import { WaitingList } from "@/components/invitations/waiting-list";
import { AccountMenu } from "@/components/profile/account-menu";
import { TopBar } from "@/components/shell/top-bar";
import { Button, ButtonLink } from "@/components/ui/button";
import { ListCard, ListRow } from "@/components/ui/list";
import { Pill } from "@/components/ui/pill";
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { Tabs } from "@/components/ui/tabs";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { formatMoney } from "@/lib/money/format-money";
import { planPath } from "@/lib/plans/plan-path";
import type { Plan, PlanStatus } from "@/lib/plans/plans";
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
  return <PlanOrderControl order={ordering.order} onChoose={ordering.choose} />;
}

function OpenPlans({ plans, ordering, hasOthers }: Ordered & Readonly<{ hasOthers: boolean }>) {
  const newPlan = (
    <ButtonLink href={NEW_PLAN_PATH} size="sm" variant="secondary" icon={<Plus aria-hidden />}>
      Nuevo Plan
    </ButtonLink>
  );
  return (
    <>
      <Summary plans={plans} />
      <WaitingList plans={plans} />
      <div className="pt-6.5 pb-3.5">
        <SectionTitle action={plans.length > 0 ? newPlan : null}>Tus Planes</SectionTitle>
        <OrderOf plans={plans} ordering={ordering} />
      </div>
      {plans.length > 0 ? (
        <PlanStack plans={ordering.sort(plans)} />
      ) : (
        <EmptyState
          ticket="calm"
          title={hasOthers ? "No tienes Planes abiertos" : "Crea tu primer Plan"}
          description="Para un viaje, la casa, una salida o lo que compartan. Agrega a tus amigos y dividan los gastos."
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

const SECTIONS = { open: null, archived: "archivados", trash: "papelera" } as const;
type SectionId = keyof typeof SECTIONS;
const SECTION_IDS = Object.keys(SECTIONS) as SectionId[];

/** The open section stays in the address, so reloading or coming back to it shows the same one. */
function useSection() {
  const wanted = useSearchParams().get("ver");
  const [section, setSection] = useState<SectionId>(
    SECTION_IDS.find((id) => wanted !== null && SECTIONS[id] === wanted) ?? "open",
  );
  function show(id: string) {
    const next = SECTION_IDS.find((known) => known === id) ?? "open";
    setSection(next);
    const query = SECTIONS[next] === null ? "" : `?ver=${SECTIONS[next]}`;
    window.history.replaceState(null, "", `${window.location.pathname}${query}`);
  }
  return [section, show] as const;
}

function PlansBody({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const [section, show] = useSection();
  const ordering = usePlanOrder();
  const withStatus = (wanted: PlanStatus) => plans.filter(({ status }) => status === wanted);
  const open = withStatus("active");

  // Only the section that shows is drawn: each one can have hundreds of Plans.
  const content: Record<SectionId, () => ReactNode> = {
    open: () => (
      <OpenPlans plans={open} ordering={ordering} hasOthers={open.length < plans.length} />
    ),
    archived: () => <ArchivedPlans plans={withStatus("archived")} ordering={ordering} />,
    trash: () => <TrashedPlans plans={withStatus("trashed")} />,
  };
  const labels: Record<SectionId, string> = {
    open: "Tus Planes",
    archived: "Archivados",
    trash: "Papelera",
  };
  return (
    <>
      <Tabs
        label="Secciones de tus Planes"
        value={section}
        onValueChange={show}
        tabs={SECTION_IDS.map((id) => ({
          id,
          label: labels[id],
          content: id === section ? content[id]() : null,
        }))}
      />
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
      <TopBar actions={<AccountMenu />} />
      <div className="px-4">
        <PlansContent />
      </div>
    </>
  );
}
