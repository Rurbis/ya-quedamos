"use client";

import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { INITIAL_PLAN, type DemoPlan } from "./demo-plan";

type DemoContextValue = readonly [DemoPlan, Dispatch<SetStateAction<DemoPlan>>];

const DemoContext = createContext<DemoContextValue | null>(null);

/** Keeps the sample Plan while you move between its screens. A reload starts over. */
export function DemoProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [plan, setPlan] = useState(INITIAL_PLAN);

  // A new row is new only for a moment: coming back to the screen later must not drop it in again.
  const { freshId } = plan;
  useEffect(() => {
    if (freshId === null) return;
    const timer = window.setTimeout(
      () => setPlan((current) => ({ ...current, freshId: null })),
      4000,
    );
    return () => window.clearTimeout(timer);
  }, [freshId]);

  const value = useMemo(() => [plan, setPlan] as const, [plan]);
  return <DemoContext value={value}>{children}</DemoContext>;
}

export function useDemoPlan(): DemoContextValue {
  const value = use(DemoContext);
  if (value === null) throw new Error("useDemoPlan needs a DemoProvider above it");
  return value;
}
