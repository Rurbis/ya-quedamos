import type { SupabaseClient } from "@supabase/supabase-js";
import { isAppleTouch } from "@/lib/install/apple";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";
import { fromBase64Url } from "./base64url.ts";

/*
 * Push on this device (SPEC-notifications §3, "Activar push"): the browser subscribes with the app's
 * public key and the database keeps where to send. Permission is asked only when the person taps the
 * switch, never when the app opens.
 */

type Client = SupabaseClient<Database>;

/** The app's public key, inlined at build time: empty while push is not set up (§9, criterion 6). */
export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushSupport =
  /** It can be turned on. */
  | "ready"
  /** This version of the app has no VAPID keys. */
  | "not_ready"
  /** iPhone and iPad only push to web apps on the Home Screen. */
  | "needs_home_screen"
  /** Opened from the Home Screen, and still without push: iOS before 16.4. */
  | "needs_update"
  /** The browser has no Web Push. */
  | "unsupported"
  /** The person blocked notifications for the site. */
  | "blocked";

type Browser = {
  window: Window & typeof globalThis;
  navigator: Navigator;
  publicKey: string;
};

export function pushSupport({ window, navigator, publicKey }: Browser): PushSupport {
  if (!publicKey) return "not_ready";
  const hasPush =
    "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (!hasPush) {
    if (!isAppleTouch(navigator)) return "unsupported";
    return navigator.standalone ? "needs_update" : "needs_home_screen";
  }
  return window.Notification.permission === "denied" ? "blocked" : "ready";
}

/** The service worker that shows the pushes. Registering it asks nothing of the person. */
export async function registerPushWorker(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

/** Tells the database where to send this person's pushes. */
export async function saveDevice(client: Client, subscription: PushSubscription): Promise<void> {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error("subscription without keys");
  await answer(
    client.rpc("save_push_subscription", { endpoint, p256dh: keys.p256dh, auth_secret: keys.auth }),
  );
}

/**
 * Turns push on here. subscribe() asks for permission itself, and it must be the first thing the tap
 * does: Safari only allows it within the gesture. Null if the person said no.
 */
export async function turnOnDevice(
  client: Client,
  registration: ServiceWorkerRegistration,
  publicKey: string = VAPID_PUBLIC_KEY,
): Promise<PushSubscription | null> {
  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: fromBase64Url(publicKey),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotAllowedError") return null;
    throw error;
  }
  try {
    await saveDevice(client, subscription);
  } catch (error) {
    // Not kept: the switch stays off, as it is for the database.
    await subscription.unsubscribe();
    throw error;
  }
  return subscription;
}

/** Turns push off here: the database forgets the device, and the browser its subscription. */
export async function turnOffDevice(client: Client, subscription: PushSubscription) {
  await answer(client.rpc("forget_push_subscription", { endpoint: subscription.endpoint }));
  await subscription.unsubscribe();
}

/** The subscription of this browser, if push is on here. */
export async function currentDevice(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  return registration ? registration.pushManager.getSubscription() : null;
}

/**
 * Signing out: nobody else who signs in here gets this person's pushes, and signing out everywhere
 * stops them on every device (a lost phone shows nothing more). It runs before the session ends: each
 * person can only forget their own. The browser lets go of its subscription even if the database did
 * not hear it: then the push service answers 410 and the Worker forgets the device by itself.
 */
export async function forgetDevices(client: Client, scope: "local" | "global"): Promise<void> {
  const subscription = "serviceWorker" in navigator ? await currentDevice() : null;
  if (scope === "local" && !subscription) return;
  try {
    await answer(
      client.rpc(
        "forget_push_subscription",
        scope === "global" ? {} : { endpoint: subscription?.endpoint },
      ),
    );
  } finally {
    await subscription?.unsubscribe();
  }
}
