import { afterEach, describe, expect, it, vi } from "vitest";
import {
  INSTALL_CHANGE,
  INSTALL_SCRIPT,
  installWay,
  openInstallDialog,
  type InstallPrompt,
} from "./install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/150.0";

function way({
  userAgent = ANDROID,
  maxTouchPoints = 5,
  onHomeScreen = false,
  standalone = false,
  dialog = false,
}) {
  return installWay({
    navigator: { userAgent, maxTouchPoints, standalone },
    matchMedia: () => ({ matches: onHomeScreen }),
    yqInstall: dialog ? ({} as InstallPrompt) : null,
  } as unknown as Window);
}

describe("installWay", () => {
  it("opens the browser's dialog when there is one", () => {
    expect(way({ dialog: true })).toBe("dialog");
    expect(way({})).toBe("none");
  });

  it("explains the steps on iPhone and iPad, and not on a Mac", () => {
    expect(way({ userAgent: IPHONE })).toBe("steps");
    expect(way({ userAgent: MAC, maxTouchPoints: 5 })).toBe("steps");
    expect(way({ userAgent: MAC, maxTouchPoints: 0 })).toBe("none");
  });

  it("offers nothing once the app is on the home screen", () => {
    expect(way({ userAgent: IPHONE, standalone: true })).toBe("none");
    expect(way({ dialog: true, onHomeScreen: true })).toBe("none");
  });
});

describe("the browser's dialog", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A page with the script of <head> already run. */
  function page() {
    const window = new EventTarget() as Window & typeof globalThis;
    const changes = vi.fn();
    window.addEventListener(INSTALL_CHANGE, changes);
    vi.stubGlobal("window", window);
    // In a browser these are the same object.
    new Function("window", "addEventListener", "dispatchEvent", INSTALL_SCRIPT)(
      window,
      window.addEventListener.bind(window),
      window.dispatchEvent.bind(window),
    );
    return { window, changes };
  }

  const offer = () =>
    Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt: vi.fn(() => Promise.resolve()),
      userChoice: Promise.resolve({ outcome: "dismissed" as const }),
    });

  it("waits for a tap, and opens only once", async () => {
    const { window, changes } = page();
    const event = offer();
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(window.yqInstall).toBe(event);
    expect(changes).toHaveBeenCalledTimes(1);

    await openInstallDialog();
    await openInstallDialog();
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(window.yqInstall).toBeNull();
    expect(changes).toHaveBeenCalledTimes(2);
  });

  it("goes away when the app is installed from the browser's own menu", () => {
    const { window } = page();
    window.dispatchEvent(offer());
    window.dispatchEvent(new Event("appinstalled"));
    expect(window.yqInstall).toBeNull();
  });
});
