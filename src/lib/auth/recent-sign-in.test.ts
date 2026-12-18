import { describe, expect, it } from "vitest";
import { signedInRecently } from "./recent-sign-in";

const NOW = Date.UTC(2026, 11, 18, 12, 0, 0);
const minutesAgo = (minutes: number) => NOW / 1000 - minutes * 60;

describe("signedInRecently", () => {
  it("is true for less than 15 minutes, with a minute to spare to finish", () => {
    expect(signedInRecently([{ method: "otp", timestamp: minutesAgo(1) }], NOW)).toBe(true);
    expect(signedInRecently([{ method: "oauth", timestamp: minutesAgo(13) }], NOW)).toBe(true);
    expect(signedInRecently([{ method: "otp", timestamp: minutesAgo(14.5) }], NOW)).toBe(false);
  });

  it("asks again when it is older", () => {
    expect(signedInRecently([{ method: "password", timestamp: minutesAgo(60) }], NOW)).toBe(false);
  });

  it("asks again when the token does not say", () => {
    expect(signedInRecently(undefined, NOW)).toBe(false);
    expect(signedInRecently([], NOW)).toBe(false);
    expect(signedInRecently(["otp"], NOW)).toBe(false);
    expect(signedInRecently([{ method: "otp" }], NOW)).toBe(false);
  });
});
