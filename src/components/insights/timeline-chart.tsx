"use client";

import { usePlan } from "@/components/plan/plan-provider";
import { ColumnChart } from "@/components/ui/column-chart";
import { Section } from "@/components/ui/section";
import { formatTick, nameBucket, type Summary, type TimeUnit } from "@/lib/insights/insights";
import { formatMoney } from "@/lib/money/format-money";

const WORDS: Readonly<
  Record<TimeUnit, { title: string; column: string; most: string; zero: string }>
> = {
  day: {
    title: "Por día",
    column: "Día",
    most: "El día que más gastaron",
    zero: "Los días sin gastos no aparecen.",
  },
  week: {
    title: "Por semana",
    column: "Semana",
    most: "La semana que más gastaron",
    zero: "Las semanas sin gastos no aparecen.",
  },
  month: {
    title: "Por mes",
    column: "Mes",
    most: "El mes que más gastaron",
    zero: "Los meses sin gastos no aparecen.",
  },
};

/** How much was spent over time (SPEC-insights §3). */
export function TimelineChart({ summary }: Readonly<{ summary: Summary }>) {
  const { currency } = usePlan();
  const { unit, buckets } = summary.timeline;
  const words = WORDS[unit];
  const crossesYears = buckets[0]?.from.slice(0, 4) !== buckets.at(-1)?.to.slice(0, 4);

  const columns = buckets.map((bucket, index) => ({
    key: bucket.from,
    value: bucket.amountMinor,
    name: nameBucket(bucket, unit, "long", crossesYears),
    axisName: nameBucket(
      bucket,
      unit,
      "short",
      unit === "month" && crossesYears && (index === 0 || bucket.from.endsWith("-01-01")),
    ),
  }));

  return (
    <Section title="En el tiempo" description={words.title}>
      <ColumnChart
        columns={columns}
        formatValue={(value) => formatMoney(value, currency)}
        formatTick={(value) => formatTick(value, currency)}
        label={`Gastos ${words.title.toLowerCase()}`}
        peakLabel={words.most}
        columnLabel={words.column}
        valueLabel="Gastaron"
        hint="Usa las flechas para recorrer las columnas. Todos los montos están en la tabla."
        zeroNote={words.zero}
      />
    </Section>
  );
}
