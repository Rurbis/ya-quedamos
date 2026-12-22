"use client";

import { Repeat } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@/components/data/use-query";
import { ExpenseIcon } from "@/components/expenses/expense-icon";
import { usePlan } from "@/components/plan/plan-provider";
import { Amount } from "@/components/ui/amount";
import { Button } from "@/components/ui/button";
import { ListCard, ListRow } from "@/components/ui/list";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/screen-states";
import { Section } from "@/components/ui/section";
import { queryCache } from "@/lib/data/query-cache";
import { describeError } from "@/lib/errors/describe-error";
import { MAX_RECURRING, describeRecurring } from "@/lib/recurring/recurring";
import { recurringQuery } from "./recurring-queries";
import { RecurringSheet } from "./recurring-sheet";

/** The section "Gastos recurrentes" of Ajustes del Plan (SPEC-recurring §4). */
export function PlanRecurring() {
  const plan = usePlan();
  const query = recurringQuery(plan.id);
  const { data, error } = useQuery(query);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = data?.find(({ id }) => id === chosenId);
  const section = useRef<HTMLDivElement>(null);

  // The details of an expense that repeats link here.
  const loaded = data !== undefined;
  useEffect(() => {
    if (loaded && window.location.hash === "#recurrentes") {
      section.current?.scrollIntoView({ block: "start" });
    }
  }, [loaded]);

  return (
    <div ref={section} id="recurrentes" className="scroll-mt-20">
      <Section
        title="Gastos recurrentes"
        description={
          data && data.length > 0
            ? `${data.length} de ${MAX_RECURRING}. Se anotan solos a las 6 de la mañana del día que toca.`
            : undefined
        }
      >
        {data === undefined ? (
          error ? (
            <ErrorState
              title="No pudimos cargar los gastos recurrentes"
              description={describeError(error)}
              action={
                <Button variant="secondary" onClick={() => void queryCache.load(query)}>
                  Reintentar
                </Button>
              }
            />
          ) : (
            <ListSkeleton rows={2} label="Cargando los gastos recurrentes" />
          )
        ) : data.length === 0 ? (
          <EmptyState
            icon={<Repeat aria-hidden />}
            title="Ninguno todavía"
            description="Al agregar un gasto, toca «No se repite» y elige cada cuándo. La renta o el internet se anotan solos."
          />
        ) : (
          <ListCard>
            <ul className="divide-y divide-line">
              {data.map((recurring) => (
                <ListRow
                  key={recurring.id}
                  leading={<ExpenseIcon category={recurring.category} />}
                  title={recurring.description}
                  description={
                    recurring.pauseReason && recurring.pauseReason !== "paused" ? (
                      <span className="text-warning">{describeRecurring(recurring)}</span>
                    ) : (
                      describeRecurring(recurring)
                    )
                  }
                  trailing={<Amount amountMinor={recurring.amountMinor} currency={plan.currency} />}
                  onSelect={() => setChosenId(recurring.id)}
                  // When it is due, or why it is paused, must be read whole.
                  wrap
                />
              ))}
            </ul>
          </ListCard>
        )}
      </Section>
      <RecurringSheet
        open={chosen !== undefined}
        onOpenChange={(open) => {
          if (!open) setChosenId(null);
        }}
        plan={plan}
        recurring={chosen}
      />
    </div>
  );
}
