import { X } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/lib/cx";

type HintProps = {
  children: ReactNode;
  onClose: () => void;
  /** Where along its width the button is, from 0 to 1. The second one is for two columns (max-xs). */
  at: number;
  atNarrow?: number;
  className?: string;
};

/** A few words that point down at the button to use next. It never covers it, and closes for good. */
export function Hint({ children, onClose, at, atNarrow = at, className }: Readonly<HintProps>) {
  return (
    <div
      role="note"
      className={cx("yq-hint pointer-events-none relative flex justify-center", className)}
      style={{ "--at": `${at * 100}%`, "--at-narrow": `${atNarrow * 100}%` } as CSSProperties}
    >
      <div className="pointer-events-auto flex min-h-11 items-center rounded-[1.375rem] bg-deep pl-4 text-on-brand">
        <p className="min-w-0 py-2 text-body-sm font-semibold">{children}</p>
        <button
          type="button"
          aria-label="Cerrar la pista"
          onClick={onClose}
          className="yq-press flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:-outline-offset-4 focus-visible:outline-cream"
        >
          <X aria-hidden className="size-4.5" />
        </button>
      </div>
    </div>
  );
}
