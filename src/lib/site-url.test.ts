import { describe, expect, it } from "vitest";
import { canBeIndexed } from "./site-url";

describe("canBeIndexed", () => {
  it("keeps the trial address of Cloudflare out of search engines", () => {
    expect(canBeIndexed(new URL("https://ya-quedamos-dev.someone.workers.dev"))).toBe(false);
    expect(canBeIndexed(new URL("https://yaquedamos.example"))).toBe(true);
  });
});
