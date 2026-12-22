import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

/** public/sw.js, run in a stand-in for the service worker's global scope. */
function loadWorker(windows: { url: string }[] = []) {
  const handlers = new Map<string, (event: unknown) => void>();
  const shown: { title: string; options: unknown }[] = [];
  const opened: string[] = [];
  const clients = windows.map((window) => ({
    ...window,
    focus: vi.fn(async () => undefined),
    navigate: vi.fn(async (url: string) => url),
  }));
  const self = {
    location: new URL("https://yaquedamos.example/sw.js"),
    addEventListener: (type: string, handler: (event: unknown) => void) =>
      handlers.set(type, handler),
    skipWaiting: vi.fn(),
    registration: {
      showNotification: async (title: string, options: unknown) => {
        shown.push({ title, options });
      },
    },
    clients: {
      claim: vi.fn(async () => undefined),
      matchAll: vi.fn(async () => clients),
      openWindow: vi.fn(async (url: string) => {
        opened.push(url);
        return null;
      }),
    },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });

  async function dispatch(type: string, event: object) {
    const waits: Promise<unknown>[] = [];
    handlers.get(type)?.({ ...event, waitUntil: (work: Promise<unknown>) => waits.push(work) });
    await Promise.all(waits);
  }
  return { dispatch, shown, opened, clients };
}

const message = {
  title: "Ana agregó «Tacos»",
  body: "$480.00 · 🏠 Depa",
  url: "/planes/1?gasto=2",
  tag: "notice-7",
};
const data = (value: unknown) => ({ json: () => value });

describe("the service worker", () => {
  it("shows each push with its words, and remembers where it leads", async () => {
    const worker = loadWorker();
    await worker.dispatch("push", { data: data(message) });
    expect(worker.shown).toEqual([
      {
        title: message.title,
        options: {
          body: message.body,
          tag: message.tag,
          icon: "/icons/icon-192.png",
          badge: "/icons/badge-96.png",
          lang: "es-MX",
          data: { url: message.url },
        },
      },
    ]);
  });

  it("shows a general notice when it cannot read the push: it never stays silent", async () => {
    const worker = loadWorker();
    await worker.dispatch("push", { data: null });
    await worker.dispatch("push", {
      data: {
        json: () => {
          throw new SyntaxError("not JSON");
        },
      },
    });
    expect(worker.shown.map(({ title }) => title)).toEqual(["Ya Quedamos", "Ya Quedamos"]);
    expect(worker.shown[0]?.options).toMatchObject({
      body: "Tienes un aviso nuevo",
      data: { url: "/notificaciones" },
    });
  });

  it("opens the screen of the notice in the app's window when there is one", async () => {
    const worker = loadWorker([{ url: "https://yaquedamos.example/planes" }]);
    const close = vi.fn();
    await worker.dispatch("notificationclick", {
      notification: { close, data: { url: message.url } },
    });
    expect(close).toHaveBeenCalled();
    expect(worker.clients[0]?.focus).toHaveBeenCalled();
    expect(worker.clients[0]?.navigate).toHaveBeenCalledWith(
      "https://yaquedamos.example/planes/1?gasto=2",
    );
    expect(worker.opened).toEqual([]);
  });

  it("opens a new window otherwise, and only to screens of the app", async () => {
    const worker = loadWorker([{ url: "https://elsewhere.example/" }]);
    await worker.dispatch("notificationclick", {
      notification: { close: vi.fn(), data: { url: message.url } },
    });
    await worker.dispatch("notificationclick", {
      notification: { close: vi.fn(), data: { url: "https://evil.example/phish" } },
    });
    expect(worker.opened).toEqual([
      "https://yaquedamos.example/planes/1?gasto=2",
      "https://yaquedamos.example/notificaciones",
    ]);
  });
});
