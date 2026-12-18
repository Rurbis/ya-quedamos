import { afterEach, describe, expect, it, vi } from "vitest";
import {
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
  applyThemePreference,
  parseThemePreference,
  readStoredThemePreference,
  storeThemePreference,
} from "./theme";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

function blockedStorage() {
  const fail = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  return { getItem: fail, setItem: fail, removeItem: fail };
}

function fakeRoot(initial: Record<string, string> = {}) {
  const attributes = new Map(Object.entries(initial));
  return {
    attributes,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseThemePreference", () => {
  it("keeps a manual light or dark choice", () => {
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("dark")).toBe("dark");
  });

  it("falls back to following the device for anything else", () => {
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference("system")).toBe("system");
    expect(parseThemePreference("DARK")).toBe("system");
    expect(parseThemePreference("")).toBe("system");
  });
});

describe("applyThemePreference", () => {
  it("sets data-theme on the root for a manual choice", () => {
    const root = fakeRoot();

    applyThemePreference("dark", root);

    expect(root.attributes.get("data-theme")).toBe("dark");
  });

  it("removes data-theme so the device decides", () => {
    const root = fakeRoot({ "data-theme": "light" });

    applyThemePreference("system", root);

    expect(root.attributes.has("data-theme")).toBe(false);
  });
});

describe("readStoredThemePreference", () => {
  it("reads the saved choice", () => {
    vi.stubGlobal("localStorage", fakeStorage({ [THEME_STORAGE_KEY]: "light" }));

    expect(readStoredThemePreference()).toBe("light");
  });

  it("follows the device when nothing is saved", () => {
    vi.stubGlobal("localStorage", fakeStorage());

    expect(readStoredThemePreference()).toBe("system");
  });

  it("follows the device when the browser blocks storage", () => {
    vi.stubGlobal("localStorage", blockedStorage());

    expect(readStoredThemePreference()).toBe("system");
  });
});

describe("storeThemePreference", () => {
  it("saves a manual choice", () => {
    const storage = fakeStorage();
    vi.stubGlobal("localStorage", storage);

    expect(storeThemePreference("dark")).toBe(true);
    expect(storage.data.get(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("forgets the choice when going back to automatic", () => {
    const storage = fakeStorage({ [THEME_STORAGE_KEY]: "dark" });
    vi.stubGlobal("localStorage", storage);

    expect(storeThemePreference("system")).toBe(true);
    expect(storage.data.has(THEME_STORAGE_KEY)).toBe(false);
  });

  it("reports failure when the browser blocks storage", () => {
    vi.stubGlobal("localStorage", blockedStorage());

    expect(storeThemePreference("dark")).toBe(false);
  });
});

describe("THEME_SCRIPT (runs in <head> before the first paint)", () => {
  function runScript(storage: object, root: object) {
    // The script reads the globals `localStorage` and `document`; parameters stand in for them.
    const run = new Function("localStorage", "document", THEME_SCRIPT) as (
      s: object,
      d: object,
    ) => void;
    run(storage, { documentElement: root });
  }

  it("applies a saved manual choice", () => {
    const root = fakeRoot();

    runScript(fakeStorage({ [THEME_STORAGE_KEY]: "dark" }), root);

    expect(root.attributes.get("data-theme")).toBe("dark");
  });

  it("leaves the page alone when nothing valid is saved", () => {
    const root = fakeRoot();

    runScript(fakeStorage({ [THEME_STORAGE_KEY]: "<img src=x>" }), root);

    expect(root.attributes.size).toBe(0);
  });

  it("never throws when the browser blocks storage", () => {
    const root = fakeRoot();

    expect(() => runScript(blockedStorage(), root)).not.toThrow();
    expect(root.attributes.size).toBe(0);
  });
});
