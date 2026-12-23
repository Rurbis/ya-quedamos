import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HOME_PATH,
  readReturnPath,
  rememberReturnPath,
  safeReturnPath,
  takeReturnPath,
  withReturnPath,
} from "./return-path";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("safeReturnPath", () => {
  it.each(["/planes", "/ajustes", "/planes/123?tab=saldos", "/planes/123#gasto-4"])(
    "keeps %j, a screen of the app",
    (path) => {
      expect(safeReturnPath(path)).toBe(path);
    },
  );

  it.each([
    "https://malo.example/planes",
    "//malo.example",
    "/\\malo.example",
    "/\t/malo.example",
    "\\\\malo.example",
    "javascript:alert(1)",
    "data:text/html,hola",
    "planes",
    " /planes",
    "/%zz",
    "",
    null,
    undefined,
  ])("ignores %j", (path) => {
    expect(safeReturnPath(path)).toBe(HOME_PATH);
  });

  it.each([
    "/entrar",
    "/entrar/listo?code=1",
    "/crear-cuenta",
    "/contrasena",
    "/bienvenida",
    "/planes/../entrar",
  ])("does not go back to %j, which would loop", (path) => {
    expect(safeReturnPath(path)).toBe(HOME_PATH);
  });

  it("does not mistake other screens for those", () => {
    expect(safeReturnPath("/entrar-en-calor")).toBe("/entrar-en-calor");
  });
});

describe("withReturnPath", () => {
  it("carries the screen the person asked for", () => {
    const url = withReturnPath("/entrar", "/planes/1?tab=saldos&x=1");

    expect(url).toBe("/entrar?regreso=%2Fplanes%2F1%3Ftab%3Dsaldos%26x%3D1");
    expect(readReturnPath(url.slice("/entrar".length))).toBe("/planes/1?tab=saldos&x=1");
  });

  it("stays short for the home of the app", () => {
    expect(withReturnPath("/entrar", HOME_PATH)).toBe("/entrar");
    expect(readReturnPath("")).toBe(HOME_PATH);
  });
});

describe("while the person is at Google", () => {
  function stubStorage() {
    const data = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    });
    return data;
  }

  it("remembers the path once", () => {
    stubStorage();
    rememberReturnPath("/ajustes");

    expect(takeReturnPath()).toBe("/ajustes");
    expect(takeReturnPath()).toBe(HOME_PATH);
  });

  it("checks it again when it comes back", () => {
    const data = stubStorage();
    rememberReturnPath("/ajustes");
    for (const key of data.keys()) data.set(key, "https://malo.example");

    expect(takeReturnPath()).toBe(HOME_PATH);
  });

  it("goes home when the browser blocks storage", () => {
    const fail = () => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    };
    vi.stubGlobal("sessionStorage", { getItem: fail, setItem: fail, removeItem: fail });

    expect(() => rememberReturnPath("/ajustes")).not.toThrow();
    expect(takeReturnPath()).toBe(HOME_PATH);
  });
});
