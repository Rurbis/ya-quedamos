import { afterEach, describe, expect, it, vi } from "vitest";
import { forgetMethod, readLastMethod, rememberMethod } from "./last-method";

function stubStorage() {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  });
  return data;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the last way to sign in", () => {
  it.each(["google", "code", "password"] as const)("remembers %j", (method) => {
    stubStorage();
    rememberMethod(method);

    expect(readLastMethod()).toBe(method);
  });

  it("keeps only the last one", () => {
    const data = stubStorage();
    rememberMethod("google");
    rememberMethod("code");

    expect(readLastMethod()).toBe("code");
    expect(data.size).toBe(1);
  });

  it("is empty on a device where nobody has signed in", () => {
    stubStorage();

    expect(readLastMethod()).toBeNull();
  });

  it("ignores what it does not know", () => {
    const data = stubStorage();
    rememberMethod("google");
    for (const key of data.keys()) data.set(key, "paloma mensajera");

    expect(readLastMethod()).toBeNull();
  });

  it("leaves nothing behind when it is forgotten", () => {
    const data = stubStorage();
    rememberMethod("password");
    forgetMethod();

    expect(readLastMethod()).toBeNull();
    expect(data.size).toBe(0);
  });

  it("does without it when the browser blocks storage", () => {
    const fail = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: fail, setItem: fail, removeItem: fail });

    expect(() => rememberMethod("google")).not.toThrow();
    expect(() => forgetMethod()).not.toThrow();
    expect(readLastMethod()).toBeNull();
  });
});
