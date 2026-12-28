import type { CSSProperties, ReactNode } from "react";
import { formatMoney } from "@/lib/money/format-money";
import { rollParts } from "@/lib/money/roll-parts";
import { cx } from "@/lib/cx";

export type AmountTone = "default" | "brand" | "positive" | "negative" | "muted" | "inherit";

const TONES: Record<AmountTone, string> = {
  default: "text-ink",
  brand: "text-brand-ink",
  positive: "text-positive",
  negative: "text-negative",
  muted: "text-ink-muted",
  inherit: "",
};

type AmountProps = {
  amountMinor: number;
  currency: string;
  /** Color only reinforces: always pair it with words such as "te deben" or "debes". */
  tone?: AmountTone;
  /** Show the minus sign. Off by default: the words around the amount carry the direction. */
  signed?: boolean;
  className?: string;
};

/** An amount inside lists and sentences. For the large balance that moves, use RollingAmount. */
export function Amount({
  amountMinor,
  currency,
  tone = "default",
  signed = false,
  className,
}: AmountProps) {
  return (
    <span className={cx("font-semibold whitespace-nowrap tabular-nums", TONES[tone], className)}>
      {formatMoney(signed ? amountMinor : Math.abs(amountMinor), currency)}
    </span>
  );
}

type RowAmountProps = Omit<AmountProps, "signed"> & {
  /** Short word above the amount: "debes", "prestaste", "pagaste". */
  label: ReactNode;
  /** All of it, when the amount is only what is missing: "de $150.00". */
  ofMinor?: number;
};

/** The right side of an expense row: a word and the amount, in the same tone. */
export function RowAmount({ label, ofMinor, tone = "default", ...amount }: RowAmountProps) {
  return (
    <span className="flex flex-col items-end max-xs:flex-row max-xs:flex-wrap max-xs:items-baseline max-xs:gap-x-1.5">
      <span className={cx("text-caption", TONES[tone])}>{label}</span>
      <Amount {...amount} tone={tone} />
      {ofMinor === undefined ? null : (
        <span className="text-caption whitespace-nowrap text-ink-muted tabular-nums">
          de {formatMoney(ofMinor, amount.currency)}
        </span>
      )}
    </span>
  );
}

// One text node per digit: ten lines that slide behind a one-line window.
const STRIP = Array.from({ length: 10 }, (_, digit) => digit).join("\n");

const ROLL_SIZES = { md: "2rem", lg: "2.75rem", xl: "2.875rem" } as const;

type RollingAmountProps = Omit<AmountProps, "signed"> & {
  /** Largest size; a long amount gets smaller until it fits its @container. */
  size?: keyof typeof ROLL_SIZES;
};

/**
 * The large balance: each digit rolls to its value when the amount changes. Screen readers get the
 * whole amount once, as text; the rolling digits are hidden from them. Give it a parent with
 * `@container` so that long amounts shrink instead of overflowing.
 */
export function RollingAmount({
  amountMinor,
  currency,
  tone = "brand",
  size = "xl",
  className,
}: RollingAmountProps) {
  const text = formatMoney(Math.abs(amountMinor), currency);
  const style = {
    "--chars": text.length,
    "--roll-size": ROLL_SIZES[size],
  } as CSSProperties;

  return (
    <span className={cx("relative inline-flex", TONES[tone], className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="yq-roll select-none" style={style}>
        {rollParts(text).map((part) =>
          part.kind === "text" ? (
            <span key={`text-${part.place}`}>{part.text}</span>
          ) : (
            <span key={`digit-${part.place}`} className="yq-roll-digit">
              <span
                className="yq-roll-strip"
                style={{ "--digit": part.digit, "--place": part.place } as CSSProperties}
              >
                {STRIP}
              </span>
            </span>
          ),
        )}
      </span>
    </span>
  );
}
