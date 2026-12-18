"use client";

import { useEffect, useEffectEvent, useRef, type CSSProperties } from "react";
import { cx } from "@/lib/cx";
import { SPLASH_TARGET_SELECTOR, hasOpened, markOpened } from "@/lib/splash/splash";
import { LogoMark } from "./logo-mark";
import { APP_NAME } from "./wordmark";

/** A breath after the last letter lands. */
const PAUSE_MS = 260;

const ended = (animations: readonly Animation[]) =>
  Promise.allSettled(animations.map((animation) => animation.finished));

/** The finite animations inside the splash: not its endless pattern nor its own safety fade. */
function entranceOf(splash: HTMLElement): Animation[] {
  return splash.getAnimations({ subtree: true }).filter(({ effect }) => {
    const isOwn = effect instanceof KeyframeEffect && effect.target === splash;
    return !isOwn && effect?.getTiming().iterations !== Infinity;
  });
}

/** Rolls the card's amount from zero again. It always ends on the real digits, whatever happens. */
function rollAmounts(target: HTMLElement): void {
  for (const strip of target.querySelectorAll<HTMLElement>(".yq-roll-strip")) {
    const place = Number(strip.style.getPropertyValue("--place"));
    const digit = Number(strip.style.getPropertyValue("--digit"));
    strip.animate([{ transform: "translateY(0)" }, { transform: `translateY(${digit * -10}%)` }], {
      duration: 900,
      delay: 380 + place * 35,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "backwards",
    });
  }
}

/** Shrinks the violet screen until it is the main card. */
function shrinkInto(splash: HTMLElement, target: HTMLElement): Animation[] {
  const from = splash.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const sides = [
    to.top - from.top,
    from.right - to.right,
    from.bottom - to.bottom,
    to.left - from.left,
  ];
  const inset = sides.map((side) => `${side}px`).join(" ");

  return [
    splash.animate(
      [
        { clipPath: "inset(0px 0px 0px 0px round 0px)" },
        { clipPath: `inset(${inset} round 28px)` },
      ],
      { duration: 620, easing: "cubic-bezier(0.6, 0, 0.1, 1)", fill: "forwards" },
    ),
    splash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: 560, fill: "both" }),
  ];
}

function isOnScreen(element: HTMLElement): boolean {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
}

const fadeOut = (element: Element, duration: number) =>
  element.animate([{ opacity: 1 }, { opacity: 0 }], { duration, fill: "forwards" });

type SplashProps = {
  /** The app's entrance: plays once per visit. Without it, it plays every time it is mounted. */
  once?: boolean;
  onDone?: () => void;
};

/**
 * The app's entrance (DESIGN.md → Motion): the logo drops, the name is written and the violet screen
 * shrinks into the main card, or fades if the screen has none. A tap or a key skips it. It comes in
 * the server's HTML, so nothing flashes before it, and it fades on its own if JavaScript fails.
 */
export function Splash({ once = false, onDone }: Readonly<SplashProps>) {
  const ref = useRef<HTMLDivElement>(null);
  const finish = useEffectEvent(() => onDone?.());

  useEffect(() => {
    const splash = ref.current;
    if (!splash) return;
    const root = document.documentElement;

    if (matchMedia("(prefers-reduced-motion: reduce)").matches || (once && hasOpened())) {
      if (once) markOpened(root);
      finish();
      return;
    }

    let state: "entering" | "leaving" | "gone" = "entering";
    let timer = 0;

    const leave = async () => {
      if (state !== "entering") return;
      state = "leaving";
      window.clearTimeout(timer);
      splash.classList.add("yq-splash-leaving");
      if (once) markOpened(root);

      if (splash.firstElementChild) fadeOut(splash.firstElementChild, 180);
      const target = document.querySelector<HTMLElement>(SPLASH_TARGET_SELECTOR);
      if (target && isOnScreen(target)) {
        rollAmounts(target);
        await ended(shrinkInto(splash, target));
      } else {
        await ended([fadeOut(splash, 320)]);
      }

      state = "gone";
      splash.classList.remove("yq-splash-leaving");
      finish();
    };

    void ended(entranceOf(splash)).then(() => {
      if (state === "entering") timer = window.setTimeout(() => void leave(), PAUSE_MS);
    });

    const skip = () => void leave();
    splash.addEventListener("pointerdown", skip);
    window.addEventListener("keydown", skip);
    return () => {
      state = "gone";
      window.clearTimeout(timer);
      splash.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
    };
  }, [once]);

  return (
    <div
      ref={ref}
      aria-hidden
      className={cx(
        "yq-splash fixed inset-0 z-60 touch-none overflow-hidden text-cream",
        once && "yq-splash-once",
      )}
    >
      <div className="relative flex flex-col items-center gap-3.5">
        <LogoMark className="yq-splash-mark size-33" />
        <div className="flex font-wordmark text-[min(2.625rem,12vw)] leading-tight font-bold tracking-[-0.02em]">
          {Array.from(APP_NAME).map((letter, index) => (
            <span
              key={index}
              className="yq-splash-letter whitespace-pre"
              style={{ "--place": index } as CSSProperties}
            >
              {letter}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
