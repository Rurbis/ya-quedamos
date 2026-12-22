// The service worker of Ya Quedamos. It only shows push notices and opens them (SPEC-notifications §6);
// it keeps nothing offline. Every push shows a notice: browsers take the permission away from sites
// that push without one. https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/

const GENERAL = { title: "Ya Quedamos", body: "Tienes un aviso nuevo", url: "/notificaciones" };

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/** What the Worker sent, or a general notice if it cannot be read. */
function readMessage(data) {
  let message = null;
  try {
    message = data ? data.json() : null;
  } catch {
    message = null;
  }
  return message && typeof message.title === "string" ? message : GENERAL;
}

self.addEventListener("push", (event) => {
  const { title, body, url, tag } = readMessage(event.data);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      lang: "es-MX",
      data: { url },
    }),
  );
});

/** Opens the screen of the notice: in a window of the app if there is one, else in a new one. */
async function open(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) {
    if (new URL(client.url).origin !== self.location.origin) continue;
    try {
      await client.focus();
      return await client.navigate(url);
    } catch {
      break;
    }
  }
  return self.clients.openWindow(url);
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url ?? GENERAL.url, self.location.origin);
  // Only screens of the app.
  const url =
    target.origin === self.location.origin
      ? target.href
      : new URL(GENERAL.url, self.location.origin).href;
  event.waitUntil(open(url));
});
