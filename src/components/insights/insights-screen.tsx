"use client";

import { ChartColumn, RotateCw } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { allExpensesQuery } from "@/components/expenses/expense-queries";
import { usePlan } from "@/components/plan/plan-provider";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { Button, ButtonLink } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/segmented-control";
import { EmptyState, ErrorState, ListSkeleton, Skeleton } from "@/components/ui/screen-states";
import { queryCache } from "@/lib/data/query-cache";
import { toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import {
  PERIODS,
  PERIOD_NAMES,
  periodRange,
  summarize,
  type Period,
  type Summary,
} from "@/lib/insights/insights";
import { formatMoney } from "@/lib/money/format-money";
import { planPath } from "@/lib/plans/plan-path";
import { CategoryChart, PeopleChart } from "./rank-chart";
import { TimelineChart } from "./timeline-chart";

/**
 * Only in the browser: the server never renders it, so the code that writes the files (jsPDF and the rest)
 * stays out of the Worker. It sits below the charts, so nobody sees it arrive.
 */
const ExportCard = dynamic(() => import("./export-card").then(({ ExportCard }) => ExportCard), {
  ssr: false,
});

const LEADS: Readonly<Record<Period, string>> = {
  all: "En todo el Plan gastaron",
  week: "En los últimos 7 días gastaron",
  month: "Este mes gastaron",
  lastMonth: "El mes pasado gastaron",
};

const EMPTY: Readonly<Record<Period, string>> = {
  all: "No hay gastos en el Plan.",
  week: "No hay gastos en los últimos 7 días.",
  month: "No hay gastos este mes.",
  lastMonth: "No hubo gastos el mes pasado.",
};

const PERIOD_OPTIONS = PERIODS.map((value) => ({ value, label: PERIOD_NAMES[value] }));

/** The headline: everything spent in the period, in how many expenses, and what falls on you. */
function SpendingTotal({ summary, period }: Readonly<{ summary: Summary; period: Period }>) {
  const { currency } = usePlan();
  const { totalMinor, count, mineMinor } = summary;
  const mine =
    mineMinor > 0 ? `a ti te tocan ${formatMoney(mineMinor, currency)}` : "a ti no te toca nada";
  return (
    <section aria-label="Total" className="@container rounded-lg bg-surface px-5 py-4">
      <p className="text-label text-ink-muted">{LEADS[period]}</p>
      <p className="text-[clamp(1.75rem,12cqi,2.875rem)] leading-tight font-bold tracking-tight wrap-anywhere text-ink">
        {formatMoney(totalMinor, currency)}
      </p>
      <p className="text-body-sm text-ink-muted">
        En {count === 1 ? "1 gasto" : `${count} gastos`} · {mine}
      </p>
    </section>
  );
}

function ChartsLoading() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">Cargando las gráficas…</span>
      <Skeleton className="h-28 rounded-lg" />
      <ListSkeleton rows={3} />
    </div>
  );
}

/** What was spent in the Plan, by category, by person and over time (SPEC-insights). */
function Charts() {
  const plan = usePlan();
  const query = allExpensesQuery(plan.id);
  const { data: expenses, error } = useQuery(query);
  const [period, setPeriod] = useState<Period>("all");

  if (!expenses) {
    if (error === undefined) return <ChartsLoading />;
    return (
      <ErrorState
        title="No pudimos cargar las gráficas"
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

  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={<ChartColumn />}
        title="Todavía no hay gastos"
        description="Cuando agreguen gastos, aquí verán en qué se fue el dinero."
        action={<ButtonLink href={planPath(plan.id)}>Ir al Plan</ButtonLink>}
      />
    );
  }

  const today = toDay();
  const summary = summarize(expenses, {
    range: periodRange(period, today),
    today,
    meId: plan.me.id,
    memberIds: plan.members.map(({ id }) => id),
  });

  return (
    <>
      <ChipGroup
        legend="Periodo"
        hideLegend
        name="periodo"
        options={PERIOD_OPTIONS}
        value={period}
        onValueChange={(value) => setPeriod(PERIODS.find((known) => known === value) ?? "all")}
      />
      {summary.count === 0 ? (
        <EmptyState
          icon={<ChartColumn />}
          title="Sin gastos en este periodo"
          description={EMPTY[period]}
          action={
            <Button variant="secondary" onClick={() => setPeriod("all")}>
              Ver todo el Plan
            </Button>
          }
        />
      ) : (
        <>
          <SpendingTotal summary={summary} period={period} />
          <CategoryChart summary={summary} />
          <PeopleChart summary={summary} />
          <TimelineChart key={`${period}:${summary.timeline.unit}`} summary={summary} />
        </>
      )}
      <ExportCard expenses={expenses} />
    </>
  );
}

export function InsightsScreen() {
  const { id, name } = usePlan();
  return (
    <>
      <AppTopBar back={{ href: planPath(id), label: name }} title="Gráficas" />
      <div className="flex flex-col gap-5 px-4 pt-4 pb-8 [--chip-bleed:1rem]">
        <Charts />
      </div>
    </>
  );
}
