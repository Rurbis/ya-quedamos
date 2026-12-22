import { randomUUID } from "node:crypto";
import { generateKeyPairSync } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { fromBase64Url, toBase64Url } from "../src/lib/push/base64url";
import { decryptPush } from "../src/lib/push/decrypt-push";

/*
 * Push in the tests. Browsers under test have no push service of their own, so the page's PushManager
 * hands out a device of e2e/fake-push.ts, whose keys only the test holds: what arrives there is read
 * the way a phone would read it.
 */

export const FAKE_PUSH = "http://127.0.0.1:3902";

/**
 * The VAPID keys the app under test is built and started with: those of the environment (CI makes a
 * pair for each run) or a new pair. Only for the tests: they are never the keys of a published app.
 */
export function testVapidKeys(): { publicKey: string; privateKey: string } {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (publicKey && privateKey) return { publicKey, privateKey };
  const { x, y, d } = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({
    format: "jwk",
  });
  const point = new Uint8Array([4, ...fromBase64Url(x ?? ""), ...fromBase64Url(y ?? "")]);
  return { publicKey: toBase64Url(point), privateKey: d ?? "" };
}

export type PushDevice = Readonly<{
  endpoint: string;
  id: string;
  p256dh: string;
  auth: string;
  keys: CryptoKeyPair;
  authSecret: Uint8Array<ArrayBuffer>;
}>;

/** A phone of the fake push service: its address and its keys (RFC 8291). */
export async function newPushDevice(): Promise<PushDevice> {
  const keys = (await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveBits",
  ])) as CryptoKeyPair;
  const authSecret = crypto.getRandomValues(new Uint8Array(16));
  const id = randomUUID();
  return {
    id,
    endpoint: `${FAKE_PUSH}/push/${id}`,
    p256dh: toBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey))),
    auth: toBase64Url(authSecret),
    keys,
    authSecret,
  };
}

/**
 * The browser's push service, stood in for: subscribing hands out the device, and remembers the key
 * the app subscribed with in sessionStorage ("test-push-key").
 */
export async function standInForPushService(context: BrowserContext, device: PushDevice) {
  const { endpoint, p256dh, auth } = device;
  await context.addInitScript(
    ({ endpoint, p256dh, auth }) => {
      if (!("PushManager" in window)) return;
      const subscription = () =>
        ({
          endpoint,
          expirationTime: null,
          options: { applicationServerKey: null, userVisibleOnly: true },
          getKey: () => null,
          toJSON: () => ({ endpoint, expirationTime: null, keys: { p256dh, auth } }),
          unsubscribe: async () => {
            localStorage.removeItem("test-push");
            return true;
          },
        }) as unknown as PushSubscription;
      PushManager.prototype.subscribe = async (options?: PushSubscriptionOptionsInit) => {
        const key = new Uint8Array(options?.applicationServerKey as ArrayBuffer);
        const text = btoa(String.fromCharCode(...key));
        sessionStorage.setItem(
          "test-push-key",
          text.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, ""),
        );
        localStorage.setItem("test-push", endpoint);
        return subscription();
      };
      PushManager.prototype.getSubscription = async () =>
        localStorage.getItem("test-push") === endpoint ? subscription() : null;
    },
    { endpoint, p256dh, auth },
  );
}

/**
 * Notifications allowed for the app. Headless Chrome reports Notification.permission as "denied" even
 * when the permission is granted (navigator.permissions says "granted"), so the page is told the truth.
 */
export async function allowNotifications(context: BrowserContext) {
  await context.grantPermissions(["notifications"]);
  await context.addInitScript(() => {
    if ("Notification" in window) {
      Object.defineProperty(Notification, "permission", { get: () => "granted" });
    }
  });
}

type Received = { body: string; ttl: string; urgency: string | null };

/** What reached the device so far, still encrypted. */
export async function receivedPushes(device: PushDevice): Promise<Received[]> {
  const response = await fetch(`${FAKE_PUSH}/received/${device.id}`);
  return (await response.json()) as Received[];
}

/** Opens a push the way the phone does, with its keys. */
export async function readPush({ body }: Received, device: PushDevice): Promise<unknown> {
  const plaintext = await decryptPush(fromBase64Url(body), device);
  return JSON.parse(new TextDecoder().decode(plaintext));
}
