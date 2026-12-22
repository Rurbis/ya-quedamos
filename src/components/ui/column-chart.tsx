"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type CSSProperties, type KeyboardEvent } from "react";
import { ListCard } from "@/components/ui/list";
import { cx } from "@/lib/cx";
import { amountTicks } from "@/lib/insights/insights";

export type Column = Readonly<{
  key: string;
  value: number;
  /** Above the chart and in the table: "Lunes 3 de noviembre". */
  name: string;
  /** Under its column, when there is room: "3 nov". */
  axisName: string;
}>;

export type ColumnChartProps = Readonly<{
  columns: readonly Column[];
  formatValue: (value: number) => string;
  /** The marks of the axis have no room for cents. */
  formatTick: (value: number) => string;
  /** Names the chart and its table: "Gastos por día". */
  label: string;
  /** Above the chart until a column is chosen: "El día que más gastaron". */
  peakLabel: string;
  /** Above a chosen column, and heading the names in the table: "Día". */
  columnLabel: string;
  /** Heading the values in the table: "Gastaron". */
  valueLabel: string;
  /** For people with a screen reader, on how to go through it. */
  hint: string;
  /** Under the table, which leaves out the columns at 0: "Los días sin gastos no aparecen." */
  zeroNote: string;
}>;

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
 * Columns of a single color over time. Touching, pointing at or moving with the arrows through a column
 * shows its value above the chart; until then, it shows the largest one. Every value is also in the table
 * under it (SPEC-insights §3).
 */
export function ColumnChart({
  columns,
  formatValue,
  formatTick,
  label,
  peakLabel,
  columnLabel,
  valueLabel,
  hint,
  zeroNote,
}: ColumnChartProps) {
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const values = columns.map(({ value }) => value);
  const ticks = amountTicks(Math.max(0, ...values));
  const top = ticks.at(-1) || 1;
  const peak = values.indexOf(Math.max(...values));
  const shown = active ?? peak;
  const shownColumn = columns[shown];
  const last = columns.length - 1;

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
    <ListCard className="py-4">
      <p aria-live="polite" className="flex min-h-14 flex-col justify-end">
        <span className="text-caption text-ink-muted">
          {active === null ? peakLabel : columnLabel}
        </span>
        {shownColumn ? (
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-heading font-semibold text-ink tabular-nums">
              {formatValue(shownColumn.value)}
            </span>
            <span className="text-body-sm text-ink-muted">{shownColumn.name}</span>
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
              {formatTick(tick)}
            </span>
          ))}
          {/* The largest mark, unseen, gives the axis its width. */}
          <span className="invisible block leading-none whitespace-nowrap">{formatTick(top)}</span>
        </div>

        <div
          role="group"
          aria-label={label}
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
            {hint}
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
            style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
          >
            {columns.map(({ key, value }, index) => (
              <div
                key={key}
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
                    style={{ "--value": value / top, "--place": index } as CSSProperties}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <span />
        <div aria-hidden className="@container relative mt-2 h-5 text-caption text-ink-muted">
          {axisNames(columns.length).map(({ index, room }) => {
            const column = columns[index];
            if (!column) return null;
            const edge = columns.length > 2 && (index === 0 || index === last);
            const center = `${((index + 0.5) / columns.length) * 100}%`;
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
                {column.axisName}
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
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr className="text-caption text-ink-muted">
              <th scope="col" className="py-1.5 text-left font-semibold">
                {columnLabel}
              </th>
              <th scope="col" className="py-1.5 text-right font-semibold">
                {valueLabel}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {columns
              .filter(({ value }) => value > 0)
              .map(({ key, name, value }) => (
                <tr key={key}>
                  <th scope="row" className="py-2 text-left font-normal text-ink">
                    {name}
                  </th>
                  <td className="py-2 text-right font-semibold text-ink tabular-nums">
                    {formatValue(value)}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        {values.includes(0) ? <p className="pt-2 text-caption text-ink-muted">{zeroNote}</p> : null}
      </details>
    </ListCard>
  );
}
