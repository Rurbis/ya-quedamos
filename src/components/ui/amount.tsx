import type { ReactNode } from "react";
import { formatMoney } from "@/lib/money/format-money";
import { cx } from "@/lib/cx";

export type AmountTone = "default" | "positive" | "negative" | "muted";

const TONES: Record<AmountTone, string> = {
  default: "text-ink",
  positive: "text-positive",
  negative: "text-negative",
  muted: "text-ink-muted",
};

type AmountProps = {
  amountMinor: number;
  currency: string;
  /** Color only reinforces: always pair it with words such as "te deben" or "debes". */
  tone?: AmountTone;
  /** "display" is the large balance of a Plan; "body" fits lists and sentences. */
  size?: "body" | "display";
  /** Show the minus sign. Off by default: the words around the amount carry the direction. */
  signed?: boolean;
  className?: string;
};

export function Amount({
  amountMinor,
  currency,
  tone = "default",
  size = "body",
  signed = false,
  className,
}: AmountProps) {
  return (
    <span
      className={cx(
        "tabular-nums",
        size === "display"
          ? "text-amount [overflow-wrap:anywhere]"
          : "text-body font-semibold whitespace-nowrap",
        TONES[tone],
        className,
      )}
    >
      {formatMoney(signed ? amountMinor : Math.abs(amountMinor), currency)}
    </span>
  );
}

type RowAmountProps = Omit<AmountProps, "size" | "signed"> & {
  /** Short word above the amount: "debes", "prestaste", "pagaste". */
  label: ReactNode;
};

/** The right side of an expense row: a word and the amount, in the same tone. */
export function RowAmount({ label, tone = "default", ...amount }: RowAmountProps) {
  return (
    <span className="flex flex-col items-end">
      <span className={cx("text-caption", TONES[tone])}>{label}</span>
      <Amount {...amount} tone={tone} />
    </span>
  );
}
