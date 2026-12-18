import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/**
 * What the ticket says about a Plan: you owe money, several payments are missing (or nothing has
 * happened yet), one is missing, or everyone is even.
 */
export type TicketMood = "owes" | "calm" | "almost" | "settled";

const BODY =
  "M30 29Q30 16 43 16H85Q98 16 98 29V110l-8.5-8-8.5 8-8.5-8-8.5 8-8.5-8-8.5 8-8.5-8L30 110Z";

// The face uses one dark ink in both themes: the paper under it stays light.
const line = {
  fill: "none",
  stroke: "var(--yq-ticket-ink)",
  strokeWidth: 3.6,
  strokeLinecap: "round",
} as const;

const limb = {
  fill: "none",
  stroke: "var(--yq-ticket-deep)",
  strokeWidth: 6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Both eyes looking the same way; (dx, dy) moves the pupils. */
function Eyes({ dx, dy }: Readonly<{ dx: number; dy: number }>) {
  return [54, 76].map((x) => (
    <g key={x} className="yq-ticket-eye">
      <ellipse cx={x} cy={46} rx={8.5} ry={10} fill="white" />
      <circle cx={x + dx} cy={46 + dy} r={4.6} fill="var(--yq-ticket-ink)" />
      <circle cx={x + dx + 1.5} cy={44.4 + dy} r={1.4} fill="white" />
    </g>
  ));
}

const MOODS: Record<TicketMood, { arms: string; face: ReactNode }> = {
  owes: {
    arms: "M30 70Q20 76 18 88M98 70Q108 76 110 88",
    face: (
      <>
        <Eyes dx={-1} dy={3} />
        <path d="M44 45A10 11 0 0 1 64 45ZM66 45A10 11 0 0 1 86 45Z" fill="var(--yq-ticket-mid)" />
        <path d="M45 34l11-5M85 34l-11-5M56 72Q65 63 74 72" {...line} />
      </>
    ),
  },
  calm: {
    arms: "M30 70Q18 72 16 84M98 70Q108 66 112 58",
    face: (
      <>
        <Eyes dx={2.6} dy={1} />
        <path d="M58 67Q65 70 72 66" {...line} />
      </>
    ),
  },
  almost: {
    arms: "M30 68Q18 68 14 58M98 68Q110 68 114 58",
    face: (
      <>
        <Eyes dx={0} dy={-1} />
        <path d="M54 64Q65 77 76 64" {...line} />
      </>
    ),
  },
  settled: {
    arms: "M30 64Q16 58 12 38M98 64Q112 58 116 38",
    face: (
      <>
        <path d="M45 49Q54 37 63 49M67 49Q76 37 85 49" {...line} />
        <path d="M53 60H77Q77 77 65 77T53 60Z" fill="var(--yq-ticket-ink)" />
        <path d="M57 72Q65 66 73 72 70 77 65 77T57 72Z" fill="var(--yq-orchid)" />
        <ellipse cx={42} cy={59} rx={5} ry={3.4} fill="var(--yq-orchid)" />
        <ellipse cx={88} cy={59} rx={5} ry={3.4} fill="var(--yq-orchid)" />
      </>
    ),
  },
};

/** The coin still lying on the floor: it is gone once everyone is even. */
function Coin() {
  return (
    <g fill="none" stroke="var(--yq-gold-deep)">
      <ellipse cx={107} cy={122} rx={9.5} ry={5.6} fill="var(--yq-gold-deep)" stroke="none" />
      <ellipse cx={107} cy={119.6} rx={9.5} ry={5.6} fill="var(--yq-gold)" stroke="none" />
      <ellipse cx={107} cy={119.6} rx={5.4} ry={2.9} strokeWidth={1.4} />
    </g>
  );
}

type TicketProps = { mood: TicketMood; className?: string };

/**
 * The character of the app. Decorative for screen readers: the words next to it always say the same.
 * A new mood remounts the drawing, so it squashes as it changes face (src/styles/motion.css).
 */
export function Ticket({ mood, className }: Readonly<TicketProps>) {
  const { arms, face } = MOODS[mood];
  return (
    <svg aria-hidden viewBox="0 0 128 132" data-mood={mood} className={cx("block", className)}>
      <ellipse cx={62} cy={126} rx={36} ry={4.5} fill="var(--yq-ticket-ink)" opacity={0.17} />
      {mood === "settled" ? null : <Coin />}
      <g key={mood} className="yq-ticket-body">
        <path d="M52 104V124h-5M76 104V124h-5" {...limb} />
        <path d={arms} {...limb} />
        <g
          fill="var(--yq-ticket-deep)"
          stroke="var(--yq-ticket-deep)"
          strokeWidth={5}
          strokeLinejoin="round"
        >
          <path d={BODY} transform="translate(-9 1)" />
          <path d={BODY} transform="translate(-6 .7)" />
          <path d={BODY} transform="translate(-3 .3)" />
        </g>
        <path
          d={BODY}
          fill="var(--yq-ticket)"
          stroke="var(--yq-ticket)"
          strokeWidth={5}
          strokeLinejoin="round"
        />
        <path
          d="M42 87h24M78 87h8M42 96h15M78 96h8"
          fill="none"
          stroke="var(--yq-ticket-mid)"
          strokeWidth={4}
          strokeLinecap="round"
        />
        {face}
      </g>
    </svg>
  );
}

/** The ticket on its sand-colored stage. A <span>, because a Plan's card is a link or a button. */
export function TicketPanel({ mood, className }: Readonly<TicketProps>) {
  return (
    <span className={cx("grid place-items-center overflow-hidden bg-panel", className)}>
      <Ticket mood={mood} className="h-full max-h-43 py-1" />
    </span>
  );
}
