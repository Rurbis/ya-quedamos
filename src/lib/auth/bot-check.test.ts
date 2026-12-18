import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BotCheckError,
  createBotCheck,
  type TurnstileApi,
  type TurnstileOptions,
} from "./bot-check";

function fakeTurnstile() {
  let options: TurnstileOptions | undefined;
  const api = {
    render: vi.fn((_: HTMLElement, given: TurnstileOptions) => {
      options = given;
      return "widget-1";
    }),
    reset: vi.fn(),
    remove: vi.fn(),
  } satisfies TurnstileApi;
  return {
    api,
    pass: (token: string) => options?.callback(token),
    expire: () => options?.["expired-callback"](),
    fail: () => options?.["error-callback"]("300010"),
  };
}

const box = { clientWidth: 360 } as HTMLElement;
const settings = { siteKey: "key", theme: "light" } as const;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createBotCheck", () => {
  it("hands out a token that was ready, once, and prepares another", async () => {
    const turnstile = fakeTurnstile();
    const check = createBotCheck(box, settings, () => Promise.resolve(turnstile.api));
    await vi.advanceTimersByTimeAsync(0);
    turnstile.pass("one");

    await expect(check.takeToken()).resolves.toBe("one");
    expect(turnstile.api.reset).toHaveBeenCalledWith("widget-1");

    const next = check.takeToken();
    turnstile.pass("two");
    await expect(next).resolves.toBe("two");
  });

  it("waits for the token when the person is faster", async () => {
    const turnstile = fakeTurnstile();
    const check = createBotCheck(box, settings, () => Promise.resolve(turnstile.api));
    const token = check.takeToken();
    await vi.advanceTimersByTimeAsync(3000);
    turnstile.pass("late");

    await expect(token).resolves.toBe("late");
  });

  it("does not use an expired token", async () => {
    const turnstile = fakeTurnstile();
    const check = createBotCheck(box, settings, () => Promise.resolve(turnstile.api));
    await vi.advanceTimersByTimeAsync(0);
    turnstile.pass("old");
    turnstile.expire();
    const token = check.takeToken();
    turnstile.pass("fresh");

    await expect(token).resolves.toBe("fresh");
  });

  it("fails when the check fails", async () => {
    const turnstile = fakeTurnstile();
    const check = createBotCheck(box, settings, () => Promise.resolve(turnstile.api));
    const token = expect(check.takeToken()).rejects.toBeInstanceOf(BotCheckError);
    await vi.advanceTimersByTimeAsync(0);
    turnstile.fail();

    await token;
  });

  it("fails instead of waiting forever", async () => {
    const turnstile = fakeTurnstile();
    const check = createBotCheck(box, settings, () => Promise.resolve(turnstile.api));
    const token = expect(check.takeToken()).rejects.toBeInstanceOf(BotCheckError);
    await vi.advanceTimersByTimeAsync(60_000);

    await token;
  });

  it("tries to load again after a blocked or failed download", async () => {
    const turnstile = fakeTurnstile();
    const load = vi
      .fn<() => Promise<TurnstileApi>>()
      .mockRejectedValueOnce(new Error("blocked"))
      .mockResolvedValue(turnstile.api);
    const check = createBotCheck(box, settings, load);
    await expect(check.takeToken()).rejects.toBeInstanceOf(BotCheckError);

    const token = check.takeToken();
    await vi.advanceTimersByTimeAsync(0);
    turnstile.pass("ok");
    await expect(token).resolves.toBe("ok");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("removes the widget when its screen closes, even while loading", async () => {
    const turnstile = fakeTurnstile();
    const check = createBotCheck(box, settings, () => Promise.resolve(turnstile.api));
    await vi.advanceTimersByTimeAsync(0);
    check.close();
    expect(turnstile.api.remove).toHaveBeenCalledWith("widget-1");

    const early = fakeTurnstile();
    createBotCheck(box, settings, () => Promise.resolve(early.api)).close();
    await vi.advanceTimersByTimeAsync(0);
    expect(early.api.render).not.toHaveBeenCalled();
  });

  it("uses the small size when there is no room for the wide one", async () => {
    const turnstile = fakeTurnstile();
    const narrow = { clientWidth: 140 } as HTMLElement;
    createBotCheck(narrow, settings, () => Promise.resolve(turnstile.api));
    await vi.advanceTimersByTimeAsync(0);

    expect(turnstile.api.render.mock.calls[0]?.[1]).toMatchObject({ size: "compact" });
  });
});
