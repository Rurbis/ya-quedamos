import { useId, type ReactNode } from "react";
import { Amount } from "@/components/ui/amount";
import { Celebration } from "@/components/ui/celebration";

type BalanceCardProps = {
  /** Positive: others owe you. Negative: you owe. Zero: everyone is even. */
  amountMinor: number;
  currency: string;
  /** Who owes what, in words: "Luis te debe $480.00 · Sofía te debe $770.00". */
  detail?: ReactNode;
  /** Usually "Registrar pago" and "Ver saldos". */
  actions?: ReactNode;
  /** The Plan was just settled: show "¡Ya quedaron!" instead of a zero. */
  celebrate?: boolean;
};

function describe(amountMinor: number) {
  if (amountMinor > 0) return { label: "Te deben", tone: "positive" } as const;
  if (amountMinor < 0) return { label: "Debes", tone: "negative" } as const;
  return { label: "Están a mano", tone: "muted" } as const;
}

/**
 * The protagonist of a Plan (DESIGN.md → Components): the label, the large amount in its money color
 * and who owes what. The body is a polite live region, so a new balance or the celebration is read
 * aloud when it changes.
 */
export function BalanceCard({
  amountMinor,
  currency,
  detail,
  actions,
  celebrate = false,
}: BalanceCardProps) {
  const labelId = useId();
  const { label, tone } = describe(amountMinor);
  const celebrating = celebrate && amountMinor === 0;

  return (
    <section
      aria-labelledby={celebrating ? undefined : labelId}
      aria-label={celebrating ? "Saldo del Plan" : undefined}
      className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-4 shadow-card"
    >
      <div aria-live="polite" className="flex flex-col gap-1">
        {celebrating ? (
          <Celebration />
        ) : (
          <>
            <h2 id={labelId} className="text-body-sm text-ink-muted">
              {label}
            </h2>
            <Amount amountMinor={amountMinor} currency={currency} tone={tone} size="display" />
            {detail ? <p className="text-body-sm text-ink-muted">{detail}</p> : null}
          </>
        )}
      </div>
      {actions ? (
        <div className="grid grid-cols-2 gap-2 [&>*:only-child]:col-span-2">{actions}</div>
      ) : null}
    </section>
  );
}
