"use client";

import { useEffect, useState, ViewTransition, type ReactNode } from "react";

/** The navigation from a card to its Plan: only then do the parts travel. */
export const TRAVEL = "plan-travel";

/** The Plan whose card was tapped, until its screen is there. */
let tapped: string | null = null;

/** Gets the parts of a card ready to travel, right before its Plan opens. */
export function useTakeOff(id: string) {
  const [leaving, setLeaving] = useState(false);
  function takeOff() {
    tapped = id;
    setLeaving(true);
  }
  return { leaving, takeOff };
}

type PlanTravelProps = {
  id: string;
  part: "ticket" | "balance";
  /** For the card: whether it was just tapped. The screen of the Plan finds out by itself. */
  leaving?: boolean;
  children: ReactNode;
};

/**
 * The parts of a Plan that travel between its card and its screen. Both sides use the same names, and
 * they only travel when the card was tapped: reaching the Plan from anywhere else, such as a notice, it
 * simply appears.
 *
 * <ViewTransition> is there for the travel only. Just by appearing on a screen it makes React start a
 * transition of the whole page, even one where nothing moves, and WebKit crashes after an empty one, as
 * soon as a sheet closes and gives the page its scroll back (e2e/motion.spec.ts).
 * Source: node_modules/next/dist/docs/app/guides/view-transitions.md → Step 1 and "transitionTypes"
 */
export function PlanTravel({ id, part, leaving, children }: Readonly<PlanTravelProps>) {
  // Decided once: adding or taking away the wrapper later would build what is inside again.
  const [arrives] = useState(() => leaving === undefined && tapped === id);
  useEffect(() => {
    if (arrives) tapped = null;
  }, [arrives]);

  if (!leaving && !arrives) return children;
  return (
    <ViewTransition
      name={`plan-${part}-${id}`}
      share={{ [TRAVEL]: `yq-travel yq-travel-${part}`, default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
