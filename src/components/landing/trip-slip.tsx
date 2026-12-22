"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Ticket } from "@/components/brand/ticket";
import { Amount, RollingAmount } from "@/components/ui/amount";
import { Avatar } from "@/components/ui/avatar";
import { cx } from "@/lib/cx";
import { moodFor, TRIP, TRIP_PAYMENTS, TRIP_SHARE, TRIP_TOTAL } from "@/lib/landing/trip";

const { currency } = TRIP;

/** A line of the ticket: what it is, the dots and how much. */
function Line({
  children,
  note,
  amountMinor,
}: Readonly<{ children: string; note?: string; amountMinor: number }>) {
  return (
    <li>
      <span className="flex items-baseline max-xs:flex-wrap max-xs:gap-x-2">
        <span className="min-w-0">{children}</span>
        <span aria-hidden className="yq-leader max-xs:hidden" />
        <Amount amountMinor={amountMinor} currency={currency} />
      </span>
      {note ? <span className="block text-body-sm text-ink-muted">{note}</span> : null}
    </li>
  );
}

/**
 * The trip of the page on a printed ticket that can be settled: each payment cheers it up, until
 * "¡Ya quedaron!". Without JavaScript it is a ticket that says who pays whom.
 */
export function TripSlip() {
  const [paid, setPaid] = useState<ReadonlySet<string>>(new Set());
  const left = TRIP_PAYMENTS.filter(({ from }) => !paid.has(from));
  const leftMinor = left.reduce((sum, { amountMinor }) => sum + amountMinor, 0);
  const settled = left.length === 0;

  function toggle(person: string) {
    const next = new Set(paid);
    if (!next.delete(person)) next.add(person);
    setPaid(next);
  }

  return (
    <section
      aria-label={`El ticket de ${TRIP.name}`}
      className="yq-torn mx-auto w-full max-w-md bg-surface pb-3 text-ink"
    >
      <div className="grid h-44 place-items-center bg-panel">
        <Ticket mood={moodFor(left.length)} className="h-41" />
      </div>
      <div className="px-4 pt-6 pb-5 sm:px-6">
        <h3 className="text-title">{TRIP.name}</h3>
        <ul className="mt-4 flex flex-col gap-2.5">
          {TRIP.expenses.map(({ description, paidBy, amountMinor }) => (
            <Line key={description} note={`Pagó ${paidBy}`} amountMinor={amountMinor}>
              {description}
            </Line>
          ))}
        </ul>
        <ul className="mt-5 flex flex-col gap-1.5 text-heading">
          <Line amountMinor={TRIP_TOTAL}>Total</Line>
          <Line amountMinor={TRIP_SHARE}>A cada quien le toca</Line>
        </ul>
        <h4 className="mt-8 text-heading">Para quedar a mano</h4>
        <ul className="mt-3 flex flex-col gap-3">
          {TRIP_PAYMENTS.map(({ from, to, amountMinor }) => {
            const done = paid.has(from);
            return (
              <li key={from} className="flex items-center gap-3 max-xs:flex-wrap">
                <span aria-hidden className="flex max-xs:hidden">
                  <Avatar
                    name={from}
                    colorIndex={(TRIP.people as readonly string[]).indexOf(from)}
                  />
                </span>
                <span className="min-w-0 flex-1 leading-tight max-xs:basis-full">
                  {`${from} le paga a ${to}`}
                  <Amount
                    amountMinor={amountMinor}
                    currency={currency}
                    tone={done ? "muted" : "default"}
                    className={cx("block", done && "line-through")}
                  />
                </span>
                <button
                  type="button"
                  aria-pressed={done}
                  onClick={() => toggle(from)}
                  className={cx(
                    "yq-press yq-needs-script inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-label",
                    done
                      ? "bg-brand-tint text-brand-ink"
                      : "bg-brand text-on-brand hover:bg-brand-hover",
                  )}
                >
                  {done ? <Check aria-hidden className="size-4.5" /> : null}
                  Ya pagó
                  <span className="sr-only">{` ${from}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div
        className={cx(
          "@container flex min-h-20 flex-wrap items-center justify-between gap-x-4 px-4 py-3 text-on-brand transition-colors duration-300 sm:px-6",
          settled ? "bg-brand" : "bg-deep",
        )}
      >
        <p aria-live="polite" className="text-title">
          {settled
            ? "¡Ya quedaron!"
            : left.length === 1
              ? "Falta 1 pago"
              : `Faltan ${left.length} pagos`}
        </p>
        {settled ? (
          <p className="text-body">Nadie le debe nada a nadie.</p>
        ) : (
          <p>
            <RollingAmount amountMinor={leftMinor} currency={currency} tone="inherit" size="md" />
          </p>
        )}
      </div>
    </section>
  );
}
