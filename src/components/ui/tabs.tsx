"use client";

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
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

/** Marks the ends where there are more tabs out of sight: there the pill fades instead of closing. */
function watchEnds(strip: HTMLDivElement, list: HTMLDivElement) {
  const measure = () => {
    const { scrollLeft, clientWidth } = strip;
    strip.toggleAttribute("data-more-before", scrollLeft > 1);
    // Not scrollWidth: it also counts the thumb, which goes a little past the end before it settles.
    strip.toggleAttribute("data-more-after", scrollLeft + clientWidth < list.offsetWidth - 1);
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(strip);
  sizes.observe(list);
  strip.addEventListener("scroll", measure, { passive: true });
  measure();
  return () => {
    sizes.disconnect();
    strip.removeEventListener("scroll", measure);
  };
}

/**
 * WAI-ARIA tabs with automatic activation: arrow keys move and select, Home and End jump to the ends,
 * and only the selected tab is in the Tab order. They sit in a pill with a thumb that slides to the
 * selected one; when they do not fit, the pill scrolls sideways and keeps the selected one in the middle.
 * https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
 */
export function Tabs({ label, tabs, defaultTab, value, onValueChange, className }: TabsProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultTab ?? tabs[0]?.id);
  const selected = value ?? uncontrolled;

  function setSelected(id: string) {
    setUncontrolled(id);
    onValueChange?.(id);
  }
  const strip = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const hasOpened = useRef(false);
  const baseId = useId();

  useLayoutEffect(
    () => (strip.current && list.current ? watchEnds(strip.current, list.current) : undefined),
    [],
  );

  // In the middle, so that the ones at its sides also show. It only slides once it is on the screen.
  useLayoutEffect(() => {
    const tab = buttons.current.get(selected ?? "");
    if (!strip.current || !tab) return;
    strip.current.scrollTo({
      left: tab.offsetLeft - (strip.current.clientWidth - tab.offsetWidth) / 2,
      behavior: hasOpened.current ? "auto" : "instant",
    });
    hasOpened.current = true;
  }, [selected]);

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
        ref={strip}
        className="yq-strip [scrollbar-width:none] overflow-x-auto rounded-full motion-safe:scroll-smooth"
      >
        <div
          ref={list}
          role="tablist"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="yq-slide w-full min-w-max auto-cols-fr"
          style={
            {
              "--count": tabs.length,
              "--at": tabs.findIndex((tab) => tab.id === selected),
            } as CSSProperties
          }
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
                  "relative min-h-11 rounded-full px-4 text-label whitespace-nowrap transition-colors duration-200 ease-out focus-visible:-outline-offset-3 max-xs:px-2",
                  isSelected
                    ? "text-on-brand focus-visible:outline-on-brand"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== selected}
          tabIndex={0}
          className="mt-3.5 rounded-lg"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
