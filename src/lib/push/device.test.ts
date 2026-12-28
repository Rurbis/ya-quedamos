import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { fromBase64Url } from "./base64url";
import { forgetDevices, pushSupport, saveDevice, turnOffDevice, turnOnDevice } from "./device";
import { sendPushesSoon } from "./send-soon";

const KEY =
  "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15";
const PHONE = "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/150.0 Mobile";

function browser({
  agent = PHONE,
  touch = 5,
  push = true,
  standalone = false,
  permission = "default" as NotificationPermission,
  publicKey = KEY,
} = {}) {
  const window = (push ? { PushManager: {}, Notification: { permission } } : {}) as Window &
    typeof globalThis;
  const navigator = {
    userAgent: agent,
    maxTouchPoints: touch,
    standalone,
    ...(push && { serviceWorker: {} }),
  } as unknown as Navigator;
  return { window, navigator, publicKey };
}

describe("whether push can be turned on here", () => {
  it("can, where the browser has Web Push and the app its key", () => {
    expect(pushSupport(browser())).toBe("ready");
  });

  it("is not ready while the app has no VAPID key", () => {
    expect(pushSupport(browser({ publicKey: "" }))).toBe("not_ready");
  });

  it("needs the Home Screen on an iPhone or iPad", () => {
    expect(pushSupport(browser({ agent: IPHONE, push: false }))).toBe("needs_home_screen");
    expect(pushSupport(browser({ agent: IPAD, touch: 5, push: false }))).toBe("needs_home_screen");
  });

  it("needs a newer iOS where the app already runs from the Home Screen", () => {
    expect(pushSupport(browser({ agent: IPHONE, push: false, standalone: true }))).toBe(
      "needs_update",
    );
    expect(pushSupport(browser({ agent: IPHONE, standalone: true }))).toBe("ready");
  });

  it("is not there in a browser without Web Push", () => {
    expect(pushSupport(browser({ agent: IPAD, touch: 0, push: false }))).toBe("unsupported");
    expect(pushSupport(browser({ push: false }))).toBe("unsupported");
  });

  it("says so when the person blocked notifications", () => {
    expect(pushSupport(browser({ permission: "denied" }))).toBe("blocked");
    expect(pushSupport(browser({ permission: "granted" }))).toBe("ready");
  });
});

type Call = { name: string; args: unknown };

function fakeClient(refuse?: string) {
  const calls: Call[] = [];
  const client = {
    rpc: vi.fn(async (name: string, args: unknown) => {
      calls.push({ name, args });
      return refuse ? { data: null, error: { message: refuse } } : { data: null, error: null };
    }),
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { access_token: "token" } } })),
    },
  } as unknown as SupabaseClient<Database>;
  return { client, calls };
}

function fakeSubscription(endpoint = "https://fcm.googleapis.com/fcm/send/abc") {
  return {
    endpoint,
    toJSON: () => ({ endpoint, keys: { p256dh: "BKeys", auth: "secret" } }),
    unsubscribe: vi.fn(async () => true),
  } as unknown as PushSubscription & { unsubscribe: ReturnType<typeof vi.fn> };
}

function fakeWorker(subscribe: () => Promise<PushSubscription>) {
  const spy = vi.fn(subscribe);
  return {
    worker: { pushManager: { subscribe: spy } } as unknown as ServiceWorkerRegistration,
    subscribe: spy,
  };
}

describe("turning push on and off here", () => {
  it("subscribes with the app's key, shown on screen, and tells the database", async () => {
    const subscription = fakeSubscription();
    const { worker, subscribe } = fakeWorker(async () => subscription);
    const { client, calls } = fakeClient();

    await expect(turnOnDevice(client, worker, KEY)).resolves.toBe(subscription);
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: fromBase64Url(KEY),
    });
    expect(calls).toEqual([
      {
        name: "save_push_subscription",
        args: { endpoint: subscription.endpoint, p256dh: "BKeys", auth_secret: "secret" },
      },
    ]);
  });

  it("stays off when the person says no", async () => {
    const { worker } = fakeWorker(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
    const { client, calls } = fakeClient();
    await expect(turnOnDevice(client, worker, KEY)).resolves.toBeNull();
    expect(calls).toEqual([]);
  });

  it("lets go of the subscription when the database did not keep it", async () => {
    const subscription = fakeSubscription();
    const { worker } = fakeWorker(async () => subscription);
    const { client } = fakeClient("not_signed_in");
    await expect(turnOnDevice(client, worker, KEY)).rejects.toMatchObject({
      message: "not_signed_in",
    });
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it("refuses a subscription without keys", async () => {
    const { client } = fakeClient();
    const keyless = { toJSON: () => ({ endpoint: "https://fcm.googleapis.com/x" }) };
    await expect(saveDevice(client, keyless as PushSubscription)).rejects.toThrow(
      "subscription without keys",
    );
  });

  it("turns off: the database forgets the device and the browser its subscription", async () => {
    const subscription = fakeSubscription();
    const { client, calls } = fakeClient();
    await turnOffDevice(client, subscription);
    expect(calls).toEqual([
      { name: "forget_push_subscription", args: { endpoint: subscription.endpoint } },
    ]);
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it("signing out everywhere forgets every device of the person", async () => {
    const { client, calls } = fakeClient();
    await forgetDevices(client, "global");
    expect(calls).toEqual([{ name: "forget_push_subscription", args: {} }]);
  });

  it("signing out here, without push here, asks nothing", async () => {
    const { client, calls } = fakeClient();
    await forgetDevices(client, "local");
    expect(calls).toEqual([]);
  });
});

describe("asking the Worker to send now", () => {
  it("goes with the session, and does not wait", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    const { client } = fakeClient();
    sendPushesSoon(client, KEY);
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    expect(fetcher).toHaveBeenCalledWith("/api/push", {
      method: "POST",
      keepalive: true,
      headers: { Authorization: "Bearer token" },
    });
    fetcher.mockRestore();
  });

  it("asks nothing while the app has no VAPID key, nor without a session", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}"));
    const { client } = fakeClient();
    sendPushesSoon(client, "");
    const signedOut = fakeClient().client;
    vi.mocked(signedOut.auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
    sendPushesSoon(signedOut, KEY);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(fetcher).not.toHaveBeenCalled();
    fetcher.mockRestore();
  });

  it("swallows a failure: the daily task sends what is left", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
    const { client } = fakeClient();
    expect(() => sendPushesSoon(client, KEY)).not.toThrow();
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalled());
    fetcher.mockRestore();
  });
});
