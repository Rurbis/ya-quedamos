"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type CSSProperties, type KeyboardEvent } from "react";
import { usePlan } from "@/components/plan/plan-provider";
import { ListCard } from "@/components/ui/list";
import { Section } from "@/components/ui/section";
import { cx } from "@/lib/cx";
import {
  amountTicks,
  formatTick,
  nameBucket,
  type Summary,
  type TimeUnit,
} from "@/lib/insights/insights";
import { formatMoney } from "@/lib/money/format-money";

const WORDS: Readonly<Record<TimeUnit, { title: string; column: string; most: string }>> = {
  day: { title: "Por día", column: "Día", most: "El día que más gastaron" },
  week: { title: "Por semana", column: "Semana", most: "La semana que más gastaron" },
  month: { title: "Por mes", column: "Mes", most: "El mes que más gastaron" },
};

/**
 * The columns that get a name under the axis, and how much room each one needs to show. With up to
 * seven columns all of them can, from the edges inwards; with more, five evenly spread. Room is counted in
 * rem, so with large text fewer names show instead of piling up.
 */
function axisNames(count: number): { index: number; room: "always" | "some" | "wide" }[] {
  const last = count - 1;
  if (count <= 7) {
    return Array.from({ length: count }, (_, index) => {
      const fromEdge = Math.min(index, last - index);
      return { index, room: fromEdge === 0 ? "always" : fromEdge === 1 ? "some" : "wide" };
    });
  }
  return [0, 0.25, 0.5, 0.75, 1].map((at, place) => ({
    index: Math.round(at * last),
    room: place === 0 || place === 4 ? "always" : place === 2 ? "some" : "wide",
  }));
}

const ROOM = {
  always: "",
  some: "hidden @min-[14rem]:block",
  wide: "hidden @min-[26rem]:block",
} as const;

/**
 * How much was spent over time, in columns of a single color. Touching, pointing at or moving with the
 * arrows through a column shows its amount above the chart; until then, it shows the largest one. Every
 * amount is also in the table under it (SPEC-insights §3).
 */
export function TimelineChart({ summary }: Readonly<{ summary: Summary }>) {
  const { currency } = usePlan();
  const { unit, buckets } = summary.timeline;
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const words = WORDS[unit];

  const amounts = buckets.map(({ amountMinor }) => amountMinor);
  const ticks = amountTicks(Math.max(0, ...amounts));
  const top = ticks.at(-1) || 1;
  const peak = amounts.indexOf(Math.max(...amounts));
  const shown = active ?? peak;
  const shownBucket = buckets[shown];
  const crossesYears = buckets[0]?.from.slice(0, 4) !== buckets.at(-1)?.to.slice(0, 4);
  const last = buckets.length - 1;

  function move(event: KeyboardEvent) {
    const next = {
      ArrowRight: shown + 1,
      ArrowLeft: shown - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(Math.max(next, 0), last));
  }

  return (
    <Section title="En el tiempo" description={words.title}>
      <ListCard className="py-4">
        <p aria-live="polite" className="flex min-h-14 flex-col justify-end">
          <span className="text-caption text-ink-muted">
            {active === null ? words.most : words.column}
          </span>
          {shownBucket ? (
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-heading font-semibold text-ink tabular-nums">
                {formatMoney(shownBucket.amountMinor, currency)}
              </span>
              <span className="text-body-sm text-ink-muted">
                {nameBucket(shownBucket, unit, "long", crossesYears)}
              </span>
            </span>
          ) : null}
        </p>

        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
          <div aria-hidden className="relative h-40 text-caption text-ink-muted tabular-nums">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-0 translate-y-1/2 leading-none whitespace-nowrap"
                style={{ bottom: `${(tick / top) * 100}%` }}
              >
                {formatTick(tick, currency)}
              </span>
            ))}
            {/* The largest mark, unseen, gives the axis its width. */}
            <span className="invisible block leading-none whitespace-nowrap">
              {formatTick(top, currency)}
            </span>
          </div>

          <div
            role="group"
            aria-label={`Gastos ${words.title.toLowerCase()}`}
            aria-describedby={hintId}
            tabIndex={0}
            onKeyDown={move}
            onBlur={() => setActive(null)}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") setActive(null);
            }}
            className="rounded-xs relative h-40"
          >
            <span id={hintId} className="sr-only">
              Usa las flechas para recorrer las columnas. Todos los montos están en la tabla.
            </span>
            {ticks.map((tick) => (
              <span
                key={tick}
                aria-hidden
                className="absolute inset-x-0 border-t border-line"
                style={{ bottom: `${(tick / top) * 100}%` }}
              />
            ))}
            <div
              aria-hidden
              className="absolute inset-0 grid"
              style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
            >
              {buckets.map(({ from, amountMinor }, index) => (
                <div
                  key={from}
                  className="flex h-full cursor-default justify-center"
                  onPointerEnter={() => setActive(index)}
                  onPointerDown={() => setActive(index)}
                >
                  <div className="h-full w-[min(1.5rem,70%)] overflow-hidden">
                    <div
                      className={cx(
                        "yq-column h-full w-full rounded-t-[4px]",
                        index === shown ? "bg-brand-ink" : "bg-brand",
                      )}
                      style={{ "--value": amountMinor / top, "--place": index } as CSSProperties}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <span />
          <div aria-hidden className="@container relative mt-2 h-5 text-caption text-ink-muted">
            {axisNames(buckets.length).map(({ index, room }) => {
              const bucket = buckets[index];
              if (!bucket) return null;
              const edge = buckets.length > 2 && (index === 0 || index === last);
              const center = `${((index + 0.5) / buckets.length) * 100}%`;
              return (
                <span
                  key={index}
                  className={cx(
                    "absolute top-0 leading-none whitespace-nowrap",
                    !edge && "-translate-x-1/2",
                    ROOM[room],
                  )}
                  style={edge ? (index === 0 ? { left: 0 } : { right: 0 }) : { left: center }}
                >
                  {nameBucket(
                    bucket,
                    unit,
                    "short",
                    unit === "month" &&
                      crossesYears &&
                      (index === 0 || bucket.from.endsWith("-01-01")),
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <details className="group mt-3 border-t border-line pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-label text-brand-ink [&::-webkit-details-marker]:hidden">
            Ver como tabla
            <ChevronDown
              aria-hidden
              className="size-4 transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <table className="w-full text-body-sm">
            <caption className="sr-only">Gastos {words.title.toLowerCase()}</caption>
            <thead>
              <tr className="text-caption text-ink-muted">
                <th scope="col" className="py-1.5 text-left font-semibold">
                  {words.column}
                </th>
                <th scope="col" className="py-1.5 text-right font-semibold">
                  Gastaron
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {buckets
                .filter(({ amountMinor }) => amountMinor > 0)
                .map((bucket) => (
                  <tr key={bucket.from}>
                    <th scope="row" className="py-2 text-left font-normal text-ink">
                      {nameBucket(bucket, unit, "long", crossesYears)}
                    </th>
                    <td className="py-2 text-right font-semibold text-ink tabular-nums">
                      {formatMoney(bucket.amountMinor, currency)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {amounts.includes(0) ? (
            <p className="pt-2 text-caption text-ink-muted">
              {unit === "day"
                ? "Los días sin gastos no aparecen."
                : unit === "week"
                  ? "Las semanas sin gastos no aparecen."
                  : "Los meses sin gastos no aparecen."}
            </p>
          ) : null}
        </details>
      </ListCard>
    </Section>
  );
}
