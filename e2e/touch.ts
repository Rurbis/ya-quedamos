import type { Page } from "@playwright/test";

type Point = readonly [x: number, y: number];
type Slide = {
  from: Point;
  to: Point;
  /** How long the finger takes. A quick one is a flick. */
  ms?: number;
  /** Keeps the finger down at the end, to look at what follows it. */
  hold?: boolean;
};

const STEPS = 12;

/**
 * A finger that slides over the screen. In Chromium it is a real touch, which goes through what the page
 * lets the browser do with it (touch-action). WebKit has no such thing here: it gets the pointer events
 * that a finger makes.
 */
export async function slide(page: Page, { from, to, ms = 240, hold = false }: Slide) {
  const isChromium = page.context().browser()?.browserType().name() === "chromium";
  const devtools = isChromium ? await page.context().newCDPSession(page) : null;

  const touch = async (kind: "Start" | "Move" | "End", [x, y]: Point) => {
    if (devtools) {
      await devtools.send("Input.dispatchTouchEvent", {
        type: `touch${kind}`,
        touchPoints: kind === "End" ? [] : [{ x, y }],
      });
      return;
    }
    await page.evaluate(
      ({ kind, x, y }) => {
        const type = { Start: "pointerdown", Move: "pointermove", End: "pointerup" }[kind];
        const shared = window as unknown as { underFinger?: Element };
        if (kind === "Start") shared.underFinger = document.elementFromPoint(x, y) ?? undefined;
        shared.underFinger?.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 7,
            pointerType: "touch",
            isPrimary: true,
            bubbles: true,
            composed: true,
            clientX: x,
            clientY: y,
          }),
        );
      },
      { kind, x, y },
    );
  };

  await touch("Start", from);
  for (let step = 1; step <= STEPS; step += 1) {
    const part = step / STEPS;
    await touch("Move", [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part]);
    await page.waitForTimeout(ms / STEPS);
  }
  const lift = async () => {
    await touch("End", to);
    await devtools?.detach();
  };
  if (!hold) await lift();
  return { lift };
}
