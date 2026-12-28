import { afterEach, describe, expect, it, vi } from "vitest";
import { entryPath, lastDoor, rememberDoor } from "./entry-path";

afterEach(() => {
  vi.unstubAllGlobals();
});

const INVITE = `/unirse/${"a".repeat(43)}`;
const FRIEND = `/amigo/${"a".repeat(22)}`;

describe("entryPath", () => {
  it.each(["/planes/nuevo", INVITE, FRIEND])(
    "offers an account to somebody new who wants %j",
    (path) => {
      expect(entryPath(path, false)).toBe(`/crear-cuenta?regreso=${encodeURIComponent(path)}`);
    },
  );

  it.each(["/planes/nuevo", INVITE, FRIEND])(
    "asks to sign in for %j where somebody already has",
    (path) => {
      expect(entryPath(path, true)).toBe(`/entrar?regreso=${encodeURIComponent(path)}`);
    },
  );

  it("asks to sign in for every other screen", () => {
    expect(entryPath("/planes", false)).toBe("/entrar");
    expect(entryPath("/ajustes", false)).toBe("/entrar?regreso=%2Fajustes");
  });
});

describe("the door the person used", () => {
  function stubStorage() {
    const data = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
    return data;
  }

  it("is the last one they saw", () => {
    stubStorage();
    expect(lastDoor()).toBe("/entrar");
    rememberDoor("/crear-cuenta");
    expect(lastDoor()).toBe("/crear-cuenta");
    rememberDoor("/entrar");
    expect(lastDoor()).toBe("/entrar");
  });

  it("is never another address", () => {
    const data = stubStorage();
    rememberDoor("/crear-cuenta");
    for (const key of data.keys()) data.set(key, "https://malo.example");

    expect(lastDoor()).toBe("/entrar");
  });

  it("is the one to sign in when the browser blocks storage", () => {
    const fail = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    vi.stubGlobal("sessionStorage", { getItem: fail, setItem: fail });

    expect(() => rememberDoor("/crear-cuenta")).not.toThrow();
    expect(lastDoor()).toBe("/entrar");
  });
});
