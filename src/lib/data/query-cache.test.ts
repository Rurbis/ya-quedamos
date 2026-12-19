import { describe, expect, it, vi } from "vitest";
import { createQueryCache } from "./query-cache";

/** A request that ends when the test says so. */
function controlled<T>() {
  const requests: { resolve: (value: T) => void; reject: (error: unknown) => void }[] = [];
  const load = () =>
    new Promise<T>((resolve, reject) => {
      requests.push({ resolve, reject });
    });
  return { load, requests };
}

describe("createQueryCache", () => {
  it("tells whoever is watching when the data arrives", async () => {
    const cache = createQueryCache();
    const listener = vi.fn();
    cache.subscribe("plans", listener);

    expect(cache.read("plans")).toEqual({});
    await cache.load({ key: "plans", load: async () => ["Playa"] });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(cache.read("plans")).toEqual({ data: ["Playa"] });
    expect(cache.read("plans")).toBe(cache.read("plans")); // React needs the same object each time.
  });

  it("asks once for two screens that want the same", async () => {
    const cache = createQueryCache();
    const { load, requests } = controlled<string>();
    const both = Promise.all([cache.load({ key: "a", load }), cache.load({ key: "a", load })]);
    expect(requests).toHaveLength(1);
    requests[0]?.resolve("x");
    await both;
    expect(cache.read("a")).toEqual({ data: "x" });
  });

  it("keeps what it had when asking again fails", async () => {
    const cache = createQueryCache();
    await cache.load({ key: "a", load: async () => 1 });
    const offline = new Error("offline");
    await cache.load({ key: "a", load: () => Promise.reject(offline) });
    expect(cache.read("a")).toEqual({ data: 1, error: offline });

    await cache.load({ key: "a", load: async () => 2 });
    expect(cache.read("a")).toEqual({ data: 2 });
  });

  it("does not ask again while the answer is fresh", async () => {
    let time = 0;
    const cache = createQueryCache(() => time);
    const load = vi.fn(async () => "url");
    const query = { key: "photo", load, freshMs: 100 };

    await cache.load(query);
    time = 99;
    await cache.load(query);
    expect(load).toHaveBeenCalledTimes(1);
    time = 100;
    await cache.load(query);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("ignores an answer from before a change", async () => {
    const cache = createQueryCache();
    const { load, requests } = controlled<string>();
    cache.subscribe("a", () => undefined);
    const before = cache.load({ key: "a", load });
    const refreshed = cache.refresh();
    expect(requests).toHaveLength(2);

    requests[1]?.resolve("new");
    await refreshed;
    requests[0]?.resolve("old");
    await before;
    expect(cache.read("a")).toEqual({ data: "new" });
  });

  it("ignores a failure from before a change", async () => {
    const cache = createQueryCache();
    const { load, requests } = controlled<string>();
    cache.subscribe("a", () => undefined);
    const before = cache.load({ key: "a", load });
    const refreshed = cache.refresh();
    requests[1]?.resolve("new");
    await refreshed;
    requests[0]?.reject(new Error("old"));
    await before;
    expect(cache.read("a")).toEqual({ data: "new" });
  });

  it("refreshes only what is on the screen", async () => {
    const cache = createQueryCache();
    const seen = vi.fn(async () => 1);
    const gone = vi.fn(async () => 1);
    cache.subscribe("seen", () => undefined);
    const leave = cache.subscribe("gone", () => undefined);
    await Promise.all([
      cache.load({ key: "seen", load: seen }),
      cache.load({ key: "gone", load: gone }),
    ]);
    leave();

    await cache.refresh();
    expect(seen).toHaveBeenCalledTimes(2);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it("shows what came with another answer, but not over a request on its way", async () => {
    const cache = createQueryCache();
    const { load, requests } = controlled<string>();
    const query = { key: "plan:1", load };
    cache.seed(query, "from the list");
    expect(cache.read("plan:1")).toEqual({ data: "from the list" });
    cache.seed(query, "from a newer list");
    expect(cache.read("plan:1")).toEqual({ data: "from a newer list" });

    const loading = cache.load(query);
    cache.seed(query, "late");
    expect(cache.read("plan:1")).toEqual({ data: "from a newer list" });
    requests[0]?.resolve("its own");
    await loading;
    expect(cache.read("plan:1")).toEqual({ data: "its own" });
  });

  it("forgets everything, even what is still on its way", async () => {
    const cache = createQueryCache();
    const { load, requests } = controlled<string>();
    const listener = vi.fn();
    cache.subscribe("a", listener);
    await cache.load({ key: "b", load: async () => 1 });
    const loading = cache.load({ key: "a", load });
    cache.clear();
    requests[0]?.resolve("secret");
    await loading;

    expect(cache.read("a")).toEqual({});
    expect(cache.read("b")).toEqual({});
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
