import { afterEach, describe, expect, it, vi } from "vitest";
import { isMissingFile, mayReload } from "./old-version";

afterEach(() => vi.unstubAllGlobals());

function fakeStorage() {
  const kept = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
  });
}

describe("isMissingFile", () => {
  it("knows the error of a screen whose file is gone", () => {
    const missing = Object.assign(new Error("Failed to load chunk /_next/static/chunks/a.js"), {
      name: "ChunkLoadError",
    });
    expect(isMissingFile(missing)).toBe(true);
    for (const other of [new Error("Failed to fetch"), null, undefined, "ChunkLoadError"]) {
      expect(isMissingFile(other)).toBe(false);
    }
  });
});

describe("mayReload", () => {
  it("lets the app reload by itself once a minute, so it never goes around in circles", () => {
    fakeStorage();
    expect(mayReload(1_000_000)).toBe(true);
    expect(mayReload(1_000_500)).toBe(false);
    expect(mayReload(1_059_999)).toBe(false);
    expect(mayReload(1_060_000)).toBe(true);
    expect(mayReload(1_060_001)).toBe(false);
  });

  it("leaves it to the person when the browser keeps nothing", () => {
    vi.stubGlobal("sessionStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("denied");
      },
    });
    expect(mayReload()).toBe(false);
  });
});
