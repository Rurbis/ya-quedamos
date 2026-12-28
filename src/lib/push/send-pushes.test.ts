import { describe, expect, it, vi } from "vitest";
import { fromBase64Url, toBase64Url } from "./base64url";
import { decryptPush } from "./decrypt-push";
import { handlePushRequest } from "./push-handler";
import {
  deliveryOf,
  flushPushes,
  isPushService,
  pushMessage,
  readPushSettings,
  settle,
  VAPID_SUBJECT,
  type Claimed,
  type Delivery,
} from "./send-pushes";
import { newVapidKeys } from "./vapid";

const SUPABASE = "http://127.0.0.1:54321";
const PLAN = "11111111-1111-4111-8111-111111111111";
const EXPENSE = "22222222-2222-4222-8222-222222222222";
const FACTS = { plan: "Depa", emoji: "🏠", currency: "MXN", actor: "Ana" };

async function newDevice(endpoint: string) {
  const subtle = globalThis.crypto.subtle;
  const keys = (await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveBits",
  ])) as CryptoKeyPair;
  const authSecret = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const p256dh = toBase64Url(new Uint8Array(await subtle.exportKey("raw", keys.publicKey)));
  return { endpoint, keys, authSecret, p256dh, auth: toBase64Url(authSecret) };
}

const claimed = (
  id: number,
  device: { endpoint: string; p256dh: string; auth: string },
  more: Partial<Claimed> = {},
): Claimed => ({
  notification_id: id,
  endpoint: device.endpoint,
  p256dh: device.p256dh,
  auth: device.auth,
  kind: "expense_added",
  plan_id: PLAN,
  entity_id: EXPENSE,
  facts: { ...FACTS, description: "Tacos", amount_minor: 48_000 },
  ...more,
});

async function settings() {
  return {
    supabaseUrl: SUPABASE,
    secretKey: "sb_secret_test",
    vapid: { ...(await newVapidKeys()), subject: VAPID_SUBJECT },
  };
}

type Sent = { url: string; init: RequestInit };

/** Supabase and the push services, as the Worker sees them. Each endpoint answers its status. */
function fakeNetwork(rows: Claimed[], statuses: Record<string, number | "down">) {
  const sent: Sent[] = [];
  const fetcher = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    sent.push({ url, init });
    if (url === `${SUPABASE}/rest/v1/rpc/claim_pushes`) return Response.json(rows);
    if (url === `${SUPABASE}/rest/v1/rpc/finish_pushes`) return new Response(null, { status: 204 });
    const status = statuses[url];
    if (status === "down") throw new TypeError("fetch failed");
    return new Response(null, { status: status ?? 201 });
  });
  return { fetcher: fetcher as typeof fetch, sent };
}

describe("where pushes may go", () => {
  it("is only the push services of the browsers", () => {
    for (const endpoint of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/QGu",
      "https://api.push.apple.com/3/device/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ]) {
      expect(isPushService(endpoint), endpoint).toBe(true);
    }
    for (const endpoint of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://push.apple.com.example.com/abc",
      "https://evilpush.apple.com.example/abc",
      "https://example.com/fcm.googleapis.com",
      "http://127.0.0.1:3902/push/a",
      "not a url",
    ]) {
      expect(isPushService(endpoint), endpoint).toBe(false);
    }
  });

  it("includes the fake service only when the tests say so", () => {
    expect(isPushService("http://127.0.0.1:3902/push/a", "http://127.0.0.1:3902")).toBe(true);
    expect(isPushService("http://127.0.0.1:3903/push/a", "http://127.0.0.1:3902")).toBe(false);
  });
});

describe("what a push service answered", () => {
  it.each([
    [201, "delivered"],
    [202, "delivered"],
    [404, "gone"],
    [410, "gone"],
    [408, "retry"],
    [429, "retry"],
    [500, "retry"],
    [503, "retry"],
    [400, "failed"],
    [401, "failed"],
    [403, "failed"],
    [413, "failed"],
  ] as const)("%i is %s", (status, delivery) => {
    expect(deliveryOf(status)).toBe(delivery);
  });
});

describe("the push message", () => {
  const device = { endpoint: "https://fcm.googleapis.com/fcm/send/a", p256dh: "x", auth: "y" };

  it("says what the bell says and opens the same screen", () => {
    expect(pushMessage(claimed(7, device))).toEqual({
      title: "Ana agregó «Tacos»",
      body: "$480.00 · 🏠 Depa",
      url: `/planes/${PLAN}?gasto=${EXPENSE}`,
      tag: "notice-7",
    });
  });

  it("goes without a Plan when it is about a friend", () => {
    const request = { kind: "friend_request", plan_id: null, facts: { actor: "Ana" } };
    expect(pushMessage(claimed(7, device, request))).toMatchObject({
      title: "Ana te mandó una solicitud de amistad",
      url: "/amigos",
    });
  });

  it("is not sent for a kind this version does not know", () => {
    expect(pushMessage(claimed(7, device, { kind: "something_new" }))).toBeNull();
    expect(pushMessage(claimed(7, device, { facts: { plan: 3 } }))).toBeNull();
  });
});

describe("how each notice ends", () => {
  const rows = (ids: number[]) =>
    ids.map((id, index) =>
      claimed(id, {
        endpoint: `https://fcm.googleapis.com/fcm/send/${index}`,
        p256dh: "",
        auth: "",
      }),
    );

  it("is sent if any device got it, retried if one may, failed otherwise", () => {
    const outcomes: Delivery[] = ["gone", "delivered", "retry", "failed", "failed", "gone"];
    expect(settle(rows([1, 1, 2, 2, 3, 3]), outcomes)).toEqual({
      sent: [1],
      retry: [2],
      failed: [3],
      delivered: ["https://fcm.googleapis.com/fcm/send/1"],
      gone: ["https://fcm.googleapis.com/fcm/send/0", "https://fcm.googleapis.com/fcm/send/5"],
    });
  });
});

describe("a run of the sender", () => {
  it("sends each push encrypted for its device, signed, and reports how they ended", async () => {
    const config = await settings();
    const phone = await newDevice("https://fcm.googleapis.com/fcm/send/phone");
    const laptop = await newDevice("https://fcm.googleapis.com/fcm/send/laptop");
    const old = await newDevice("https://updates.push.services.mozilla.com/wpush/v2/old");
    const busy = await newDevice("https://web.push.apple.com/busy");
    const strange = await newDevice("https://example.com/push");
    const rows = [
      claimed(1, phone),
      claimed(1, laptop),
      claimed(2, old, { kind: "debt_reminder", facts: { ...FACTS, amount_minor: 35_000 } }),
      claimed(3, busy),
      claimed(4, strange),
    ];
    const { fetcher, sent } = fakeNetwork(rows, {
      [old.endpoint]: 410,
      [busy.endpoint]: "down",
    });

    await expect(flushPushes(config, fetcher)).resolves.toEqual({
      sent: 1,
      failed: 2,
      retry: 1,
      gone: 1,
      devices: 5,
    });

    const finish = sent.find(({ url }) => url.endsWith("/finish_pushes"));
    expect(JSON.parse(String(finish?.init.body))).toEqual({
      sent: [1],
      failed: [2, 4],
      retry: [3],
      delivered: [phone.endpoint, laptop.endpoint],
      gone: [old.endpoint],
    });
    expect(sent.some(({ url }) => url === strange.endpoint)).toBe(false);

    const toPhone = sent.find(({ url }) => url === phone.endpoint);
    const headers = new Headers(toPhone?.init.headers);
    expect(headers.get("Content-Encoding")).toBe("aes128gcm");
    expect(headers.get("TTL")).toBe("86400");
    expect(headers.get("Authorization")).toMatch(
      new RegExp(`^vapid t=[\\w-]+\\.[\\w-]+\\.[\\w-]+, k=${config.vapid.publicKey}$`),
    );
    // One signature per push service and run.
    const toLaptop = sent.find(({ url }) => url === laptop.endpoint);
    expect(new Headers(toLaptop?.init.headers).get("Authorization")).toBe(
      headers.get("Authorization"),
    );
    const read = await decryptPush(toPhone?.init.body as Uint8Array, phone);
    expect(JSON.parse(new TextDecoder().decode(read))).toEqual({
      title: "Ana agregó «Tacos»",
      body: "$480.00 · 🏠 Depa",
      url: `/planes/${PLAN}?gasto=${EXPENSE}`,
      tag: "notice-1",
    });
    expect(fromBase64Url(phone.p256dh)).toHaveLength(65);
  });

  it("asks nothing more when nothing waits", async () => {
    const { fetcher, sent } = fakeNetwork([], {});
    await expect(flushPushes(await settings(), fetcher)).resolves.toEqual({
      sent: 0,
      failed: 0,
      retry: 0,
      gone: 0,
      devices: 0,
    });
    expect(sent.map(({ url }) => url)).toEqual([`${SUPABASE}/rest/v1/rpc/claim_pushes`]);
    expect(JSON.parse(String(sent[0]?.init.body))).toEqual({ deliveries: 10 });
  });

  it("fails loudly when the database does not answer", async () => {
    const fetcher = vi.fn(async () => new Response("down", { status: 503 })) as typeof fetch;
    await expect(flushPushes(await settings(), fetcher)).rejects.toThrow(
      "claim_pushes answered 503",
    );
  });

  it("takes nothing from the database with keys that cannot sign", async () => {
    const { fetcher, sent } = fakeNetwork([], {});
    const config = await settings();
    const broken = { ...config, vapid: { ...config.vapid, publicKey: "BAAA" } };
    await expect(flushPushes(broken, fetcher)).rejects.toThrow("not a P-256 point");
    expect(sent).toEqual([]);
  });

  it("fails loudly when it cannot say how they ended", async () => {
    const phone = await newDevice("https://fcm.googleapis.com/fcm/send/phone");
    const fetcher = vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith("/claim_pushes")
        ? Response.json([claimed(1, phone)])
        : new Response(null, { status: String(input).endsWith("/finish_pushes") ? 500 : 201 }),
    ) as typeof fetch;
    await expect(flushPushes(await settings(), fetcher)).rejects.toThrow(
      "finish_pushes answered 500",
    );
  });
});

describe("the settings for push", () => {
  const complete = {
    supabaseUrl: "https://abc.supabase.co/",
    secretKey: "sb_secret_x",
    publicKey: "BPub",
    privateKey: "priv",
  };

  it("are all needed", () => {
    expect(readPushSettings(complete)).toEqual({
      supabaseUrl: "https://abc.supabase.co",
      secretKey: "sb_secret_x",
      vapid: { publicKey: "BPub", privateKey: "priv", subject: VAPID_SUBJECT },
      testOrigin: undefined,
    });
    for (const missing of Object.keys(complete)) {
      expect(readPushSettings({ ...complete, [missing]: "" }), missing).toBeNull();
    }
    expect(readPushSettings({ ...complete, testOrigin: "http://127.0.0.1:3902" })?.testOrigin).toBe(
      "http://127.0.0.1:3902",
    );
  });
});

describe("the route /api/push", () => {
  const request = (session?: string) =>
    new Request("http://localhost/api/push", {
      method: "POST",
      headers: session ? { Authorization: session } : {},
    });

  async function routeSettings() {
    return { supabaseUrl: SUPABASE, publishableKey: "sb_publishable_x", push: await settings() };
  }

  function network(userStatus: number, claimStatus = 200) {
    return vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/v1/user")) return new Response("{}", { status: userStatus });
      if (url.endsWith("/claim_pushes")) return Response.json([], { status: claimStatus });
      return new Response(null, { status: 204 });
    }) as typeof fetch;
  }

  it("says so when push is not set up", async () => {
    const response = await handlePushRequest(request("Bearer a"), {
      ...(await routeSettings()),
      push: null,
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "push_off" });
  });

  it("only listens to someone signed in", async () => {
    const config = await routeSettings();
    const noSession = await handlePushRequest(request(), config, network(200));
    expect(noSession.status).toBe(401);
    const expired = await handlePushRequest(request("Bearer old"), config, network(401));
    expect(expired.status).toBe(401);
    expect(await expired.json()).toEqual({ error: "session_expired" });
  });

  it("sends what waits and says how it went", async () => {
    const fetcher = network(200);
    const response = await handlePushRequest(request("Bearer ok"), await routeSettings(), fetcher);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ sent: 0, failed: 0, retry: 0, gone: 0, devices: 0 });
    expect(fetcher).toHaveBeenCalledWith(
      `${SUPABASE}/auth/v1/user`,
      expect.objectContaining({
        headers: { apikey: "sb_publishable_x", Authorization: "Bearer ok" },
      }),
    );
  });

  it("leaves them waiting when the database fails", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await handlePushRequest(
      request("Bearer ok"),
      await routeSettings(),
      network(200, 500),
    );
    expect(response.status).toBe(502);
    expect(errors).toHaveBeenCalledWith(
      JSON.stringify({ event: "push.failed", detail: "claim_pushes answered 500" }),
    );
    errors.mockRestore();
  });
});
