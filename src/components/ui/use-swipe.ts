import { useEffect, useEffectEvent, type RefObject } from "react";
import { isSwipe, swipeStep } from "@/lib/gestures/swipe";

type SwipeOptions = {
  /** The finger moves sideways: how far from where it started, in pixels. */
  onMove: (dx: number, width: number) => void;
  /** It left: 1 goes to the next one, -1 to the one before, and 0 stays. */
  onEnd: (step: -1 | 0 | 1) => void;
};

/** Phones keep the sides of the screen for going back. */
const EDGE = 24;
/** The speed is the one of the last moment, not of the whole way. */
const RECENT_MS = 100;

/** Whether the finger is on something that already does something with a sideways movement. */
function isTaken(target: Element, area: Element): boolean {
  const own = target.closest("dialog, [popover], input, textarea, select");
  if (own && area.contains(own)) return true;
  for (let part: Element | null = target; part && part !== area; part = part.parentElement) {
    if (part.scrollWidth <= part.clientWidth) continue;
    if (/auto|scroll/.test(getComputedStyle(part).overflowX)) return true;
  }
  return false;
}

/** With the page made bigger with two fingers, one finger moves around it. */
const isZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

/**
 * Tells when a finger slides sideways over an area. The browser keeps scrolling up and down by itself:
 * `touch-action` leaves only the sideways movement to the page, so nothing here slows the scroll. It is
 * a shortcut: whatever it does needs a button too (WCAG 2.5.1).
 * https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action
 */
export function useSwipe(area: RefObject<HTMLElement | null>, options: SwipeOptions) {
  const onMove = useEffectEvent(options.onMove);
  const onEnd = useEffectEvent(options.onEnd);

  useEffect(() => {
    const element = area.current;
    if (!element) return;
    let finger: { id: number; x: number; y: number; swiping: boolean } | null = null;
    let trail: { x: number; time: number }[] = [];

    const start = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      // A second finger is for making the page bigger.
      if (!event.isPrimary) return leave();
      const { clientX: x, clientY: y, target } = event;
      const isAtEdge = x < EDGE || x > window.innerWidth - EDGE;
      if (isAtEdge || isZoomed() || !(target instanceof Element) || isTaken(target, element))
        return;
      finger = { id: event.pointerId, x, y, swiping: false };
      trail = [{ x, time: event.timeStamp }];
    };
    const move = (event: PointerEvent) => {
      if (finger?.id !== event.pointerId) return;
      const dx = event.clientX - finger.x;
      if (!finger.swiping) {
        const answer = isSwipe(dx, event.clientY - finger.y);
        if (answer === null) return;
        if (!answer) {
          finger = null;
          return;
        }
        finger.swiping = true;
      }
      trail = trail.filter(({ time }) => event.timeStamp - time < RECENT_MS);
      trail.push({ x: event.clientX, time: event.timeStamp });
      onMove(dx, element.clientWidth);
    };
    const end = (event: PointerEvent) => {
      if (finger?.id !== event.pointerId) return;
      const { x, swiping } = finger;
      finger = null;
      if (!swiping) return;
      const from = trail.find(({ time }) => event.timeStamp - time < RECENT_MS);
      const took = from ? event.timeStamp - from.time : 0;
      const speed = from && took > 0 ? (event.clientX - from.x) / took : 0;
      onEnd(swipeStep({ dx: event.clientX - x, speed, width: element.clientWidth }));
    };
    /** The browser took the finger, or there is another one. */
    const leave = () => {
      const wasSwiping = finger?.swiping;
      finger = null;
      if (wasSwiping) onEnd(0);
    };
    const cancel = (event: PointerEvent) => {
      if (finger?.id === event.pointerId) leave();
    };
    const onZoom = () => element.toggleAttribute("data-zoomed", isZoomed());

    element.addEventListener("pointerdown", start);
    // On the window: what was under the finger may be gone by the time it leaves.
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
    window.visualViewport?.addEventListener("resize", onZoom);
    onZoom();
    return () => {
      element.removeEventListener("pointerdown", start);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
      window.visualViewport?.removeEventListener("resize", onZoom);
    };
  }, [area]);
}
