"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { Ticket } from "@/components/brand/ticket";
import { useModalDialog, type LayerState } from "@/components/ui/use-modal-dialog";
import { cx } from "@/lib/cx";

// The party looks the same in both themes, so it uses the colors that do not change with them.
const COLORS = [
  "var(--yq-gold)",
  "var(--yq-orchid)",
  "var(--yq-cream)",
  "var(--yq-mint)",
  "var(--yq-peach)",
  "var(--yq-lilac)",
] as const;

const PIECES = 36;

/** Same "random" number for the same seed, so the server and the browser draw the same confetti. */
function scatter(seed: number): number {
  const wave = Math.sin(seed * 127.1 + 311.7) * 43_758.5453;
  return wave - Math.floor(wave);
}

// Pieces burst in a circle around the ticket; one in three is the logo, the rest are dots.
const CONFETTI = Array.from({ length: PIECES }, (_, index) => {
  const angle = (index / PIECES) * Math.PI * 2;
  const radius = 130 + scatter(index) * 130;
  return {
    id: index,
    logo: index % 3 === 0,
    small: index % 2 === 1,
    style: {
      color: COLORS[(index + Math.floor(index / COLORS.length)) % COLORS.length],
      "--x": `${Math.round(Math.cos(angle) * radius)}px`,
      "--y": `${Math.round(Math.sin(angle) * radius - 90)}px`,
      "--turn": `${Math.round((scatter(index + 50) - 0.5) * 900)}deg`,
      "--duration": `${Math.round(2400 + scatter(index + 100) * 900)}ms`,
    } as CSSProperties,
  };
});

type CelebrationProps = LayerState & {
  title?: string;
  /** What was settled, e.g. "4 gastos, $5,460.00 entre 6 amigos. Nadie le debe nada a nadie." */
  description?: ReactNode;
  /** Something useful for later, in smaller letters. */
  note?: ReactNode;
  closeLabel?: string;
};

/**
 * "¡Ya quedaron!": the whole screen when a Plan is settled (DESIGN.md → Motion). A native modal
 * dialog, so focus, Escape and screen readers work; the motion is CSS only and plays once per opening.
 */
export function Celebration({
  open,
  onOpenChange,
  title = "¡Ya quedaron!",
  description = "Nadie le debe nada a nadie.",
  note,
  closeLabel = "Listo",
}: CelebrationProps) {
  const ref = useModalDialog({ open, onOpenChange });
  const titleId = useId();
  const textId = useId();

  return (
    <dialog ref={ref} aria-labelledby={titleId} aria-describedby={textId} className="yq-party">
      <div aria-hidden>
        {CONFETTI.map(({ id, logo, small, style }) => (
          <span key={id} className="yq-confetti" style={style}>
            {logo ? (
              <LogoMark className="size-6.5" />
            ) : (
              <span
                className={cx("block rounded-full bg-current", small ? "size-2.5" : "size-3.5")}
              />
            )}
          </span>
        ))}
      </div>
      <div className="relative flex h-full flex-col overflow-y-auto p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-center">
        <div className="my-auto flex flex-col items-center py-6">
          <Ticket mood="settled" className="yq-party-ticket h-52.5" />
          <h2
            id={titleId}
            className="mt-5 text-[clamp(2.875rem,15vw,3.625rem)] leading-[0.95] font-bold tracking-[-0.04em]"
          >
            {title.split(" ").map((word, index) => (
              <span key={word}>
                {index > 0 ? " " : null}
                <span className="yq-party-word block" style={{ "--place": index } as CSSProperties}>
                  {word}
                </span>
              </span>
            ))}
          </h2>
          <div id={textId} className="yq-party-text mt-4 flex flex-col items-center gap-4">
            <p className="max-w-[25ch] text-[1.125rem] leading-snug text-balance tabular-nums">
              {description}
            </p>
            {note ? <p className="max-w-[32ch] text-body-sm text-balance">{note}</p> : null}
          </div>
        </div>
        <div className="yq-party-action mx-auto w-full max-w-md">
          <button
            type="button"
            autoFocus
            onClick={() => ref.current?.close()}
            className="yq-press min-h-13 w-full rounded-md bg-cream text-body font-semibold text-deep focus-visible:outline-cream"
          >
            {closeLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
