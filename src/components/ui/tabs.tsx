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
import { swipeLean, swipeOffset } from "@/lib/gestures/swipe";
import { useSwipe } from "./use-swipe";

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
 * A finger that slides sideways over the content also goes to the next one or the one before.
 * https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
 */
export function Tabs({ label, tabs, defaultTab, value, onValueChange, className }: TabsProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultTab ?? tabs[0]?.id);
  const selected = value ?? uncontrolled;
  const at = tabs.findIndex((tab) => tab.id === selected);
  /** The side from which the content comes in. Null until somebody changes the tab. */
  const [cameFrom, setCameFrom] = useState<"before" | "after" | null>(null);

  function setSelected(id: string) {
    if (id !== selected) {
      setCameFrom(tabs.findIndex((tab) => tab.id === id) > at ? "after" : "before");
    }
    setUncontrolled(id);
    onValueChange?.(id);
  }
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  const hasSwiped = useRef(false);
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
    // From the middle of a long section, the next one starts at its beginning.
    if (hasSwiped.current && (root.current?.getBoundingClientRect().top ?? 0) < 0) {
      root.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
    hasSwiped.current = false;
  }, [selected]);

  /** The content goes with the finger and the thumb leans to the next tab. Null lets them go. */
  function follow(dx: number | null, width = 1) {
    const hasMore = dx !== null && tabs[dx < 0 ? at + 1 : at - 1] !== undefined;
    panels.current?.toggleAttribute("data-held", dx !== null);
    list.current?.toggleAttribute("data-held", dx !== null);
    panels.current?.style.setProperty("--held", `${swipeOffset(dx ?? 0, hasMore)}px`);
    list.current?.style.setProperty("--at", `${hasMore ? at + swipeLean(dx, width) : at}`);
  }

  useSwipe(panels, {
    onMove: follow,
    onEnd(step) {
      follow(null);
      const next = tabs[at + step];
      if (step === 0 || !next) return;
      hasSwiped.current = true;
      setSelected(next.id);
    },
  });

  function select(index: number) {
    const tab = tabs[(index + tabs.length) % tabs.length];
    if (!tab) return;
    setSelected(tab.id);
    buttons.current.get(tab.id)?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: tabs.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  }

  return (
    <div ref={root} className={cx("flex scroll-mt-20 flex-col", className)}>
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
          style={{ "--count": tabs.length, "--at": at } as CSSProperties}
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
      <div ref={panels} data-from={cameFrom} className="yq-panels grow">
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
    </div>
  );
}
