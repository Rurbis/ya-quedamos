"use client";

import {
  memo,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { useMediaQuery } from "@/components/data/use-media-query";
import { planPath } from "@/lib/plans/plan-path";
import { findLatest } from "@/lib/plans/plan-order";
import type { Plan } from "@/lib/plans/plans";
import { placeCards, settleOn, WALLET_REACH } from "@/lib/plans/wallet";
import { planFacts } from "./plan-balance";
import { CARD_HEIGHT, LATEST_CARD_HEIGHT, PlanCard } from "./plan-card";

// Everything is in rem, so it grows with the letter size that the person chose.
const GAP = 0.75;
/** How far the page scrolls to go from one card to the next. */
const STEP = 15;
/** What the card holder leaves free: the floating bar on phones, and a margin on wide screens. */
const AROUND = { phone: 7, wide: 2 };
/** A finger needs this much of a card to open it. With less, a tap brings it to the middle. */
const FINGER = 2.75;
/** Its name needs this much. With less it would show cut, so the card shows only its edge. */
const NAME = 2.5;

/** The card holder needs room for a whole card and its neighbors, and more cards than fit. */
function walletQuery(count: number): string {
  const all = LATEST_CARD_HEIGHT + (count - 1) * (CARD_HEIGHT + GAP);
  const fits = "(min-height: 38rem) and (prefers-reduced-motion: no-preference)";
  return [
    `(min-width: 20rem) and (width < 48rem) and ${fits} and (height < ${all + AROUND.phone}rem)`,
    `(min-width: 48rem) and ${fits} and (height < ${all + AROUND.wide}rem)`,
  ].join(", ");
}

/** The cards of some Plans: in a card holder when they do not all fit, or one under the other. */
export function PlanStack({ plans }: Readonly<{ plans: readonly Plan[] }>) {
  const latestId = findLatest(plans);
  const asWallet = useMediaQuery(walletQuery(plans.length));
  return asWallet ? (
    <WalletCards plans={plans} latestId={latestId} />
  ) : (
    <ul className="grid gap-3">
      {plans.map((plan) => (
        <li key={plan.id} className="yq-plan-row">
          <StackedCard plan={plan} latest={plan.id === latestId} />
        </li>
      ))}
    </ul>
  );
}

const StackedCard = memo(function StackedCard({
  plan,
  latest,
  folded,
  tabIndex,
}: Readonly<{ plan: Plan; latest: boolean; folded?: boolean; tabIndex?: number }>) {
  const { id, name, emoji, currency } = plan;
  return (
    <PlanCard
      href={planPath(id)}
      id={id}
      name={name}
      emoji={emoji}
      currency={currency}
      latest={latest}
      folded={folded}
      tabIndex={tabIndex}
      {...planFacts(plan)}
    />
  );
});

/**
 * The cards in a card holder (SPEC-plans §3). The page scrolls as always along a tall empty track, and
 * the cards, on a stage that stays put, slide to where that point of the list says
 * (src/lib/plans/wallet.ts). React only draws the ones near the middle: the others keep their name for
 * screen readers.
 */
function WalletCards({
  plans,
  latestId,
}: Readonly<{ plans: readonly Plan[]; latestId: string | undefined }>) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLUListElement>(null);
  const [middle, setMiddle] = useState(0);
  const heights = useMemo(
    () => plans.map(({ id }) => (id === latestId ? LATEST_CARD_HEIGHT : CARD_HEIGHT)),
    [plans, latestId],
  );
  const lastCard = plans.length - 1;

  /** Where the list is, as placeCards understands it, and the size of a rem in pixels. */
  function readPosition() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const from = track.current?.getBoundingClientRect().top ?? 0;
    const to = stage.current?.getBoundingClientRect().top ?? 0;
    return { rem, position: Math.min(Math.max((to - from) / (STEP * rem), 0), lastCard) };
  }

  function topsAt({ rem, position }: ReturnType<typeof readPosition>) {
    const room = (stage.current?.clientHeight ?? 0) / rem;
    return placeCards({ heights, gap: GAP, stage: room }, position);
  }

  /** Puts the cards in their place and says which one is in the middle. */
  function place(): number {
    const cards = stage.current?.children;
    if (!cards) return middle;
    const now = readPosition();
    const topOf = topsAt(now);
    const near = Math.round(now.position);
    // Also around the last middle, so the ones that leave get to their place.
    const from = Math.max(Math.min(near, middle) - WALLET_REACH - 1, 0);
    const to = Math.min(Math.max(near, middle) + WALLET_REACH + 1, lastCard);
    for (let index = from; index <= to; index += 1) {
      const card = cards[index];
      if (!(card instanceof HTMLElement)) continue;
      const top = topOf(index);
      card.style.transform = `translateY(${top}rem)`;
      card.toggleAttribute("data-thin", topOf(index + 1) - top < NAME);
    }
    return near;
  }

  function goTo(index: number, behavior: ScrollBehavior) {
    if (!track.current || !stage.current) return;
    const { rem } = readPosition();
    const top = parseFloat(getComputedStyle(stage.current).top);
    const from = track.current.getBoundingClientRect().top - top;
    window.scrollBy({ top: from + index * STEP * rem, behavior });
  }

  // After every drawing: the cards that just came in still have no place.
  useLayoutEffect(() => {
    place();
  });

  const onMove = useEffectEvent(() => setMiddle(place()));
  const onRest = useEffectEvent((direction: number) => {
    const target = settleOn(readPosition().position, direction);
    if (target !== null) goTo(target, "smooth");
  });
  useEffect(() => {
    let frame = 0;
    let rest = 0;
    let touching = false;
    let last = window.scrollY;
    let direction = 0;
    const settle = () => {
      if (!touching) onRest(direction);
    };
    const settleSoon = () => {
      window.clearTimeout(rest);
      if (!touching) rest = window.setTimeout(settle, 140);
    };
    // Safari before 26.2 does not say when the scroll ends.
    const knowsTheEnd = "onscrollend" in window;
    const onScroll = () => {
      if (window.scrollY !== last) direction = Math.sign(window.scrollY - last);
      last = window.scrollY;
      window.clearTimeout(rest);
      if (!knowsTheEnd) settleSoon();
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        onMove();
      });
    };
    const onTouch = ({ touches }: TouchEvent) => {
      touching = touches.length > 0;
      settleSoon(); // A finger can also stop the cards halfway and then leave.
    };
    const sizes = new ResizeObserver(() => onMove());
    if (stage.current) sizes.observe(stage.current);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", settle);
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchend", onTouch, { passive: true });
    window.addEventListener("touchcancel", onTouch, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(rest);
      sizes.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", settle);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchend", onTouch);
      window.removeEventListener("touchcancel", onTouch);
    };
  }, []);

  const indexOf = (target: EventTarget) =>
    [...(stage.current?.children ?? [])].findIndex((card) => card.contains(target as Node));

  /** The one with the keyboard focus comes to the middle, and its neighbors can be reached next. */
  function onFocus({ target }: FocusEvent) {
    if (!target.matches(":focus-visible")) return;
    const index = indexOf(target);
    if (index < 0 || Math.abs(index - readPosition().position) < 0.02) return;
    goTo(index, "instant");
    setMiddle(index);
  }

  function onClick(event: MouseEvent) {
    const index = indexOf(event.target);
    // detail is 0 when it was not a finger or a mouse: the keyboard and screen readers open it.
    if (index < 0 || event.detail === 0) return;
    const topOf = topsAt(readPosition());
    if (topOf(index + 1) - topOf(index) >= FINGER) return;
    event.preventDefault();
    event.stopPropagation();
    goTo(index, "smooth");
  }

  return (
    <div ref={track} className="yq-wallet" style={{ "--steps": lastCard } as CSSProperties}>
      <ul ref={stage} onFocus={onFocus} onClickCapture={onClick} className="yq-wallet-stage">
        {plans.map((plan, index) => {
          const distance = Math.abs(index - middle);
          const folded = distance > WALLET_REACH;
          return (
            <li key={plan.id} className={folded ? "sr-only" : "yq-wallet-card"}>
              <StackedCard
                plan={plan}
                latest={plan.id === latestId}
                folded={folded}
                tabIndex={distance > 1 ? -1 : undefined}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
