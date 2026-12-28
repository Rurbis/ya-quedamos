"use client";

import {
  History,
  HandCoins,
  Layers,
  Link2,
  Pencil,
  Receipt,
  Repeat,
  RotateCcw,
  RotateCw,
  Trash2,
  UserRound,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useQuery } from "@/components/data/use-query";
import { ExpenseDetailsSheet } from "@/components/expenses/expense-details-sheet";
import { PAGE_SIZE, activityQuery, trashQuery } from "@/components/expenses/expense-queries";
import { usePlan } from "@/components/plan/plan-provider";
import { AppTopBar } from "@/components/shell/app-top-bar";
import { Amount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow, ListSection, RowIcon } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { Tabs } from "@/components/ui/tabs";
import { describeActivity, type ActivityTopic } from "@/lib/activity/activity";
import { queryCache, type Query } from "@/lib/data/query-cache";
import { groupByDay, nameDay, nameDayInside, nameTime, toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import { crowdOf, nameOf } from "@/lib/expenses/describe-expense";
import { planPath } from "@/lib/plans/plan-path";

const ICONS: Readonly<Record<ActivityTopic, ReactNode>> = {
  plan: <Layers />,
  member: <UserRound />,
  invite: <Link2 />,
  added: <Receipt />,
  edited: <Pencil />,
  deleted: <Trash2 />,
  back: <RotateCcw />,
  payment: <HandCoins />,
  repeats: <Repeat />,
};

function LoadFailed<T>({ error, query }: Readonly<{ error: unknown; query: Query<T> }>) {
  return (
    <ErrorState
      title="No pudimos cargar esto"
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

/** Everything that happened in the Plan. Nobody can edit it or delete it. */
function Everything() {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query = activityQuery(plan.id, limit);
  const { data, error } = useQuery(query);
  if (!data) {
    return error === undefined ? <ListSkeleton /> : <LoadFailed error={error} query={query} />;
  }

  function showMore() {
    const next = limit + PAGE_SIZE;
    if (data) queryCache.seed(activityQuery(plan.id, next), data);
    setLimit(next);
  }

  return (
    <div className="flex flex-col gap-3.5">
      <ListCard>
        {groupByDay(data.entries, ({ createdAt }) => toDay(new Date(createdAt))).map(
          ({ day, items }) => (
            <ListSection key={day} title={nameDay(day)}>
              {items.map((entry) => {
                const { topic, title, details } = describeActivity(entry, crowd, plan.currency);
                return (
                  <li key={entry.id} className="flex gap-3 py-3 max-xs:flex-wrap">
                    <span className="flex shrink-0 max-xs:hidden">
                      <RowIcon tone={topic === "deleted" ? "danger" : "brand"}>
                        {ICONS[topic]}
                      </RowIcon>
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5 max-xs:basis-full">
                      <p className="text-body leading-snug font-semibold wrap-anywhere text-ink">
                        {title}
                      </p>
                      {details.map((detail) => (
                        <p
                          key={detail}
                          className="text-body-sm wrap-anywhere text-ink-muted tabular-nums"
                        >
                          {detail}
                        </p>
                      ))}
                    </div>
                    <time
                      dateTime={entry.createdAt}
                      className="shrink-0 pt-0.5 text-caption text-ink-muted tabular-nums"
                    >
                      {nameTime(new Date(entry.createdAt))}
                    </time>
                  </li>
                );
              })}
            </ListSection>
          ),
        )}
      </ListCard>
      {data.hasMore ? (
        <Button variant="secondary" block onClick={showMore}>
          Ver más actividad
        </Button>
      ) : null}
    </div>
  );
}

/** The expenses that were deleted, which an admin can bring back. */
function Trash() {
  const plan = usePlan();
  const crowd = crowdOf(plan);
  const query = trashQuery(plan.id);
  const { data: expenses, error } = useQuery(query);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [showing, setShowing] = useState(false);
  if (!expenses) {
    return error === undefined ? <ListSkeleton /> : <LoadFailed error={error} query={query} />;
  }
  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={<Trash2 />}
        title="La papelera está vacía"
        description="Los gastos que se eliminen quedan aquí, y un admin los puede restaurar."
      />
    );
  }
  return (
    <>
      <ListCard>
        <ul className="divide-y divide-line">
          {expenses.map(({ id, description, amountMinor, deletedAt, deletedById }) => (
            <ListRow
              key={id}
              leading={
                <RowIcon tone="danger">
                  <Trash2 />
                </RowIcon>
              }
              title={description}
              description={
                deletedAt && deletedById
                  ? `${deletedById === crowd.me ? "Lo eliminaste" : `Lo eliminó ${nameOf(crowd, deletedById)}`} ${nameDayInside(toDay(new Date(deletedAt)))}`
                  : undefined
              }
              trailing={<Amount amountMinor={amountMinor} currency={plan.currency} tone="muted" />}
              onSelect={() => {
                setChosenId(id);
                setShowing(true);
              }}
            />
          ))}
        </ul>
      </ListCard>
      <ExpenseDetailsSheet
        open={showing}
        onOpenChange={setShowing}
        plan={plan}
        expense={expenses.find(({ id }) => id === chosenId)}
      />
    </>
  );
}

export function ActivityScreen() {
  const { id, name } = usePlan();
  const [tab, setTab] = useState("all");
  return (
    <>
      <AppTopBar back={{ href: planPath(id), label: name }} title="Actividad" />
      <div className="flex flex-col gap-4 px-4 pt-4">
        <p className="flex items-start gap-2 text-body-sm text-ink-muted">
          <History aria-hidden className="mt-0.5 size-4 shrink-0" />
          Todo lo que pasa en el Plan queda aquí, y nadie lo puede borrar.
        </p>
        <Tabs
          label="Partes del historial"
          value={tab}
          onValueChange={setTab}
          tabs={[
            { id: "all", label: "Todo", content: tab === "all" ? <Everything /> : null },
            { id: "trash", label: "Papelera", content: tab === "trash" ? <Trash /> : null },
          ]}
        />
      </div>
    </>
  );
}
