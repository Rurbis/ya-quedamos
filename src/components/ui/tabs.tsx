"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/lib/cx";

export type TabItem = { id: string; label: ReactNode; content: ReactNode };

type TabsProps = {
  /** Spoken name of the tab list, e.g. "Secciones del Plan". */
  label: string;
  tabs: readonly TabItem[];
  defaultTab?: string;
  /** Controlled use, e.g. a "Ver saldos" button elsewhere that opens the Saldos tab. */
  value?: string;
  onValueChange?: (id: string) => void;
  className?: string;
};

/**
 * WAI-ARIA tabs with automatic activation: arrow keys move and select, Home and End jump to the ends,
 * and only the selected tab is in the Tab order.
 * https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
 */
export function Tabs({ label, tabs, defaultTab, value, onValueChange, className }: TabsProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultTab ?? tabs[0]?.id);
  const selected = value ?? uncontrolled;

  function setSelected(id: string) {
    setUncontrolled(id);
    onValueChange?.(id);
  }
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const baseId = useId();

  function select(index: number) {
    const tab = tabs[(index + tabs.length) % tabs.length];
    if (!tab) return;
    setSelected(tab.id);
    buttons.current.get(tab.id)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = tabs.findIndex((tab) => tab.id === selected);
    const moves: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  }

  return (
    <div className={className}>
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex [scrollbar-width:none] overflow-x-auto border-b border-line"
      >
        {tabs.map((tab) => {
          const isSelected = tab.id === selected;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                if (node) buttons.current.set(tab.id, node);
                else buttons.current.delete(tab.id);
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelected(tab.id)}
              className={cx(
                "relative min-h-11 flex-1 px-3 text-label whitespace-nowrap transition-colors duration-120 ease-out",
                "after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:rounded-full after:transition-colors",
                isSelected
                  ? "text-ink after:bg-brand"
                  : "text-ink-muted after:bg-transparent hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== selected}
          tabIndex={0}
          className="rounded-sm"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
