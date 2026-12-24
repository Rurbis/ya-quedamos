import type { SupabaseClient } from "@supabase/supabase-js";

/** What one change does in the database arrives together, and one answer serves for all of it. */
const SETTLE_MS = 300;
/** After this long out of sight, a phone may have cut the connection without telling the page. */
const AWAY_MS = 5_000;
const RETRY_MS = 5_000;
/** How often to ask while nothing can be heard. */
const BLIND_MS = 20_000;

export type LiveClient = Pick<SupabaseClient, "channel" | "removeChannel"> & {
  realtime: Pick<SupabaseClient["realtime"], "setAuth" | "disconnect">;
};

// The library gives back a channel that is still closing to whoever asks for the same one again, and
// that one never opens. So the next one waits.
let closing: Promise<unknown> = Promise.resolve();

/**
 * Hears that something of this person changed, on a channel that only they can listen to. The database
 * says it (supabase/migrations/20261230100000_live_changes.sql), without saying what: the screen asks
 * again for what it shows.
 *
 * It must not depend on the connection staying alive. Android freezes the page as soon as another app is
 * in front, and what comes back is a socket that looks open and says nothing. So it connects again when
 * the person returns, and asks from time to time while there is no connection.
 *
 * Sources: https://supabase.com/docs/guides/realtime/broadcast
 * https://developer.chrome.com/docs/web-platform/page-lifecycle-api
 */
export function listenForChanges(
  client: LiveClient,
  personId: string,
  onChange: () => void,
): () => void {
  let stopped = false;
  let channel: ReturnType<LiveClient["channel"]> | null = null;
  let isLive = false;
  let restarting = false;
  let attempt = 0;
  let hiddenAt = document.visibilityState === "hidden" ? Date.now() : null;
  let settle: ReturnType<typeof setTimeout> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function changed() {
    settle ??= setTimeout(() => {
      settle = undefined;
      onChange();
    }, SETTLE_MS);
  }

  async function open() {
    attempt += 1;
    const mine = attempt;
    await closing;
    // The channel is private: the server has to know who is asking.
    await client.realtime.setAuth();
    if (stopped || mine !== attempt) return;
    const opened = client.channel(`person:${personId}`, { config: { private: true } });
    channel = opened;
    opened.on("broadcast", { event: "changed" }, changed).subscribe((status) => {
      if (channel !== opened) return;
      isLive = status === "SUBSCRIBED";
      if (isLive) {
        // What happened while it connected, or was cut off, was not heard.
        changed();
      } else if (status === "CLOSED") {
        // The library comes back by itself from an error, not from this.
        tryLater();
      }
    });
  }

  function tryLater() {
    clearTimeout(retry);
    if (!stopped) retry = setTimeout(() => void restart(), RETRY_MS);
  }

  async function restart() {
    if (restarting || stopped) return;
    restarting = true;
    clearTimeout(retry);
    const old = channel;
    channel = null;
    isLive = false;
    // First the socket: leaving a channel waits for an answer, which a dead one never gives.
    closing = client.realtime
      .disconnect()
      .then(() => old && client.removeChannel(old))
      .catch(() => undefined);
    await open().catch(tryLater);
    restarting = false;
  }

  function onVisibility() {
    if (document.visibilityState === "hidden") {
      hiddenAt = Date.now();
    } else {
      if (hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS) void restart();
      hiddenAt = null;
    }
  }
  const onOnline = () => void restart();

  const blind = setInterval(() => {
    if (!isLive && navigator.onLine && document.visibilityState === "visible") onChange();
  }, BLIND_MS);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", onOnline);
  open().catch(tryLater);

  return () => {
    stopped = true;
    clearTimeout(settle);
    clearTimeout(retry);
    clearInterval(blind);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("online", onOnline);
    if (channel) closing = client.removeChannel(channel).catch(() => undefined);
    channel = null;
  };
}
