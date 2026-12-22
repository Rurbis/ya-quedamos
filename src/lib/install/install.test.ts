import { describe, expect, it } from "vitest";
import { installWay, type InstallPrompt } from "./install";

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
