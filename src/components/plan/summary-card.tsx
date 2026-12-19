import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { Wordmark } from "@/components/brand/wordmark";
import { RollingAmount } from "@/components/ui/amount";
import { SPLASH_TARGET } from "@/lib/splash/splash";

type SummaryCardProps = {
  /** Total across every Plan: what others owe you (positive) or what you owe (negative). */
  amountMinor: number;
  currency: string;
  /** A fact worth a look, usually a Pill with tone "onBrand": "Debes $640.00 en Depa". */
  note?: ReactNode;
};

/** The main card: the summary of every Plan. One of the three places for the brand's gradient. */
export function SummaryCard({ amountMinor, currency, note }: SummaryCardProps) {
  return (
    <section
      aria-label="Resumen de tus Planes"
      {...SPLASH_TARGET}
      className="yq-hero relative flex min-h-49 flex-col overflow-hidden rounded-lg p-4.5 text-on-brand"
    >
      <LogoMark className="absolute -top-4 -left-27 size-67.5 -rotate-12 text-rose opacity-60" />
      <Wordmark className="relative text-[1.25rem] leading-tight" />
      <div className="@container relative mt-auto text-right">
        <p className="text-label">
          {amountMinor === 0 ? "Estás a mano" : amountMinor < 0 ? "Debes" : "Te deben"}
        </p>
        <RollingAmount amountMinor={amountMinor} currency={currency} tone="inherit" size="lg" />
      </div>
      {note ? <div className="relative mt-2.5 flex flex-wrap gap-2">{note}</div> : null}
    </section>
  );
}
