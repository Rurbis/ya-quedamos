import { afterEach, describe, expect, it, vi } from "vitest";
import { SPLASH_SCRIPT, SPLASH_STORAGE_KEY, hasOpened, markOpened } from "./splash";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

function blockedStorage() {
  const fail = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  return { getItem: fail, setItem: fail };
}

function fakeRoot() {
  const attributes = new Map<string, string>();
  return {
    attributes,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
  };
}

/** Runs the inline script the way the browser does and returns the attributes it left on <html>. */
function runScript(storage: object) {
  const root = fakeRoot();
  new Function("sessionStorage", "document", SPLASH_SCRIPT)(storage, { documentElement: root });
  return root.attributes;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the entrance flag", () => {
  it("is off on the first visit and on after it is marked", () => {
    const storage = fakeStorage();
    vi.stubGlobal("sessionStorage", storage);
    const root = fakeRoot();

    expect(hasOpened()).toBe(false);
    expect(markOpened(root)).toBe(true);

    expect(hasOpened()).toBe(true);
    expect(storage.data.get(SPLASH_STORAGE_KEY)).toBe("1");
    expect(root.attributes.has("data-yq-opened")).toBe(true);
  });

  it("counts blocked storage as seen and still hides the entrance on this page", () => {
    vi.stubGlobal("sessionStorage", blockedStorage());
    const root = fakeRoot();

    expect(hasOpened()).toBe(true);
    expect(markOpened(root)).toBe(false);
    expect(root.attributes.has("data-yq-opened")).toBe(true);
  });
});

describe("SPLASH_SCRIPT", () => {
  it("lets the entrance play on the first visit", () => {
    expect(runScript(fakeStorage()).size).toBe(0);
  });

  it("hides it when it was already seen or when storage is blocked", () => {
    expect(runScript(fakeStorage({ [SPLASH_STORAGE_KEY]: "1" })).has("data-yq-opened")).toBe(true);
    expect(runScript(blockedStorage()).has("data-yq-opened")).toBe(true);
  });
});
