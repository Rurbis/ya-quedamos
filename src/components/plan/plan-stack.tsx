"use client";

import {
  memo,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { useMediaQuery } from "@/components/data/use-media-query";
import { planPath } from "@/lib/plans/plan-path";
import type { Plan } from "@/lib/plans/plans";
import { lastPosition, placeCards, settleOn, WALLET_REACH } from "@/lib/plans/wallet";
import { planFacts } from "./plan-balance";
import { CARD_HEIGHT, PlanCard } from "./plan-card";

// Everything is in rem, so it grows with the letter size that the person chose.
const GAP = 0.75;
/** How far the page scrolls to go from one card to the next: the middle one follows the finger. */
const STEP = CARD_HEIGHT + GAP;
/**
 * How much there is at least between the top bar and the list in "Tus Planes". On tall screens that is
 * not enough for the first card to start in the middle, so it starts higher.
 */
const ABOVE = 18.5;
/** What the card holder leaves free: the top bar, and the floating one or a margin on wide screens. */
const AROUND = { phone: 10.5, wide: 6 };
/** A finger needs this much of a card to open it. With less, a tap brings it to the middle. */
const FINGER = 2.75;
/** Its name needs this much. With less it would show cut, so the card shows only its color. */
const NAME = 2.625;
/** Its amount needs almost all of the card: a number cut in half says nothing. */
const AMOUNT = CARD_HEIGHT - 0.5;

/** The card holder needs room for a whole card and its neighbors, and more cards than fit. */
function walletQuery(count: number): string {
  const all = count * STEP - GAP;
  const fits = "(min-height: 38rem) and (prefers-reduced-motion: no-preference)";
  return [
    `(min-width: 20rem) and (width < 48rem) and ${fits} and (height < ${all + AROUND.phone}rem)`,
    `(min-width: 48rem) and ${fits} and (height < ${all + AROUND.wide}rem)`,
  ].join(", ");
}

type PlanStackProps = Readonly<{
  plans: readonly Plan[];
  /** What there is at least between the top bar and the list, in rem. */
  above?: number;
}>;

/** The cards of some Plans: in a card holder when they do not all fit, or one under the other. */
export function PlanStack({ plans, above = ABOVE }: PlanStackProps) {
  const asWallet = useMediaQuery(walletQuery(plans.length));
  return asWallet ? (
    <WalletCards plans={plans} above={above} />
  ) : (
    // One column that a long name cannot widen.
    <ul className="grid grid-cols-1 gap-3">
      {plans.map((plan) => (
        <li key={plan.id} className="yq-plan-row">
          <StackedCard plan={plan} />
        </li>
      ))}
    </ul>
  );
}

const StackedCard = memo(function StackedCard({
  plan,
  folded,
  tabIndex,
}: Readonly<{ plan: Plan; folded?: boolean; tabIndex?: number }>) {
  const { id, name, emoji, currency, createdAt } = plan;
  return (
    <PlanCard
      href={planPath(id)}
      id={id}
      name={name}
      emoji={emoji}
      currency={currency}
      createdAt={createdAt}
      folded={folded}
      tabIndex={tabIndex}
      {...planFacts(plan)}
    />
  );
});

/** How long the list waits, once it stops, to put a card in the middle. In milliseconds. */
const WAIT = {
  finger: 40,
  /** A mouse wheel moves in jumps: the next one may be on its way. */
  wheel: 220,
  /** Where the browser does not say when the scroll ends (Safari before 26.2). */
  guess: 140,
};

/**
 * The cards in a card holder (SPEC-plans §3). The page scrolls as always along a tall empty track, and
 * the cards, on a stage that stays put, slide to where that point of the list says
 * (src/lib/plans/wallet.ts). The stage starts over what is above the list, so that the first card also
 * gets to the middle of the screen. React only draws the cards near the middle: the others keep their
 * name for screen readers.
 */
function WalletCards({ plans, above }: Required<PlanStackProps>) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLUListElement>(null);
  const [middle, setMiddle] = useState(0);
  const lastCard = plans.length - 1;
  const end = lastPosition(plans.length);

  /** Where the list is, as placeCards understands it, and the size of a rem in pixels. */
  function readPosition() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const from = track.current?.getBoundingClientRect().top ?? 0;
    const to = parseFloat(stage.current ? getComputedStyle(stage.current).top : "0");
    // Under 0, the first card is still on its way to the middle.
    return { rem, position: Math.min((to - from) / (STEP * rem), end) };
  }

  /** Where the top of a card goes, and how much of it shows until the next one or the end. */
  function cardsAt({ rem, position }: ReturnType<typeof readPosition>) {
    const room = (stage.current?.clientHeight ?? 0) / rem;
    const lead = (room - CARD_HEIGHT) / 2;
    const start = Math.min(lead, above);
    const wallet = { height: CARD_HEIGHT, gap: GAP, lead, start, stage: room };
    const topOf = placeCards(wallet, Math.max(position, 0));
    const showing = (index: number) =>
      (index === lastCard ? room : topOf(index + 1)) - topOf(index);
    return { topOf, showing };
  }

  /** Puts the cards in their place and says which one is in the middle. */
  function place(): number {
    const cards = stage.current?.children;
    if (!cards) return middle;
    const now = readPosition();
    const { topOf, showing } = cardsAt(now);
    const near = Math.max(Math.round(now.position), 0);
    // Also around the last middle, so the ones that leave get to their place.
    const from = Math.max(Math.min(near, middle) - WALLET_REACH - 1, 0);
    const to = Math.min(Math.max(near, middle) + WALLET_REACH + 1, lastCard);
    for (let index = from; index <= to; index += 1) {
      const card = cards[index];
      if (!(card instanceof HTMLElement)) continue;
      const shows = showing(index);
      card.style.transform = `translateY(${topOf(index)}rem)`;
      card.toggleAttribute("data-thin", shows < NAME);
      card.toggleAttribute("data-covered", shows < AMOUNT);
    }
    return near;
  }

  function goTo(index: number, behavior: ScrollBehavior) {
    const { rem, position } = readPosition();
    window.scrollBy({ top: (Math.min(index, end) - position) * STEP * rem, behavior });
  }

  // After every drawing: the cards that just came in still have no place.
  useLayoutEffect(() => {
    place();
  });

  const onMove = useEffectEvent(() => setMiddle(place()));
  const onRest = useEffectEvent((direction: number) => {
    const { position } = readPosition();
    // Above the list the page rests wherever it is left.
    if (position < -0.5 || window.scrollY <= 0) return;
    const target = settleOn(position, direction);
    if (target !== null) goTo(Math.max(target, 0), "smooth");
  });
  useEffect(() => {
    let frame = 0;
    let rest = 0;
    let touching = false;
    let wheeling = false;
    let last = window.scrollY;
    let direction = 0;
    const knowsTheEnd = "onscrollend" in window;
    /** Nothing moves the cards while a finger is on them, nor while they still slide. */
    const settleIn = (wait: number) => {
      window.clearTimeout(rest);
      if (!touching) rest = window.setTimeout(() => onRest(direction), wait);
    };
    const onScroll = () => {
      if (window.scrollY !== last) direction = Math.sign(window.scrollY - last);
      last = window.scrollY;
      window.clearTimeout(rest);
      if (!knowsTheEnd) settleIn(WAIT.guess);
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        onMove();
      });
    };
    const onScrollEnd = () => settleIn(wheeling ? WAIT.wheel : WAIT.finger);
    const onWheel = () => {
      wheeling = true;
      window.clearTimeout(rest);
    };
    const onTouch = ({ touches }: TouchEvent) => {
      touching = touches.length > 0;
      wheeling = false;
      settleIn(WAIT.guess); // A finger can also stop the cards halfway and then leave.
    };
    const sizes = new ResizeObserver(() => onMove());
    if (stage.current) sizes.observe(stage.current);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", onScrollEnd);
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchend", onTouch, { passive: true });
    window.addEventListener("touchcancel", onTouch, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(rest);
      sizes.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("wheel", onWheel);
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
    // The last one stays under the middle: it already shows whole there.
    if (index < 0 || Math.abs(Math.min(index, end) - readPosition().position) < 0.02) return;
    goTo(index, "instant");
    setMiddle(Math.min(index, end));
  }

  function onClick(event: MouseEvent) {
    const index = indexOf(event.target);
    // detail is 0 when it was not a finger or a mouse: the keyboard and screen readers open it.
    if (index < 0 || event.detail === 0) return;
    if (cardsAt(readPosition()).showing(index) >= FINGER) return;
    event.preventDefault();
    event.stopPropagation();
    goTo(index, "smooth");
  }

  const sizes = {
    "--card": `${CARD_HEIGHT}rem`,
    "--above": `${above}rem`,
    "--way": `${end * STEP}rem`,
  } as CSSProperties;
  return (
    <div ref={track} className="yq-wallet" style={sizes}>
      <ul ref={stage} onFocus={onFocus} onClickCapture={onClick} className="yq-wallet-stage">
        {plans.map((plan, index) => {
          const distance = Math.abs(index - middle);
          const folded = distance > WALLET_REACH;
          return (
            <li key={plan.id} className={folded ? "sr-only" : "yq-wallet-card"}>
              <StackedCard plan={plan} folded={folded} tabIndex={distance > 1 ? -1 : undefined} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
