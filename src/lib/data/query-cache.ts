/**
 * What the screens have already loaded, kept in memory: coming back to a screen shows the last thing it
 * had at once, while it asks again. Nothing is written to the device, and signing out empties it.
 */

export type Query<T> = {
  /** Two queries with the same key share what they load. */
  key: string;
  load: () => Promise<T>;
  /** How long the answer is good without asking again. By default it is always asked again. */
  freshMs?: number;
};

export type QueryState<T> = {
  data?: T;
  /** Why the last attempt failed. What had loaded before stays in `data`. */
  error?: unknown;
};

type Entry = {
  query: Query<unknown>;
  state: QueryState<unknown>;
  loadedAt: number;
  pending: Promise<void> | null;
};

const EMPTY: QueryState<never> = {};

export function createQueryCache(now: () => number = Date.now) {
  const entries = new Map<string, Entry>();
  const listeners = new Map<string, Set<() => void>>();

  function publish(key: string, entry: Entry, state: QueryState<unknown>) {
    entry.state = state;
    listeners.get(key)?.forEach((listener) => listener());
  }

  function isFresh({ query, state, loadedAt }: Entry) {
    return state.data !== undefined && now() - loadedAt < (query.freshMs ?? 0);
  }

  /** Asks for the data. Never rejects: a failure ends up in the state. */
  function load<T>(query: Query<T>, { restart = false } = {}): Promise<void> {
    const entry = entries.get(query.key) ?? { query, state: EMPTY, loadedAt: 0, pending: null };
    entries.set(query.key, entry);
    entry.query = query;
    if (isFresh(entry)) return Promise.resolve();
    if (entry.pending && !restart) return entry.pending;

    const attempt: Promise<void> = query.load().then(
      (data) => {
        if (entry.pending !== attempt) return; // A newer request is on its way, or it was cleared.
        entry.pending = null;
        entry.loadedAt = now();
        publish(query.key, entry, { data });
      },
      (error: unknown) => {
        if (entry.pending !== attempt) return;
        entry.pending = null;
        publish(query.key, entry, { ...entry.state, error });
      },
    );
    entry.pending = attempt;
    return attempt;
  }

  return {
    read: <T>(key: string) => (entries.get(key)?.state ?? EMPTY) as QueryState<T>,

    subscribe(key: string, listener: () => void): () => void {
      const watching = listeners.get(key) ?? new Set();
      listeners.set(key, watching.add(listener));
      return () => {
        watching.delete(listener);
        if (watching.size === 0 && listeners.get(key) === watching) listeners.delete(key);
      };
    },

    load,

    /** Something changed: asks again for everything on the screen, even if a request is on its way. */
    async refresh(): Promise<void> {
      const watched = [...entries].filter(([key]) => listeners.has(key));
      await Promise.all(watched.map(([, { query }]) => load(query, { restart: true })));
    },

    /** Keeps an answer that came along with another one, to show while the query asks for its own. */
    seed<T>(query: Query<T>, data: T): void {
      const entry = entries.get(query.key);
      if (!entry) {
        entries.set(query.key, { query, state: { data }, loadedAt: 0, pending: null });
      } else if (!entry.pending) {
        publish(query.key, entry, { data });
      }
    },

    clear(): void {
      for (const [key, entry] of entries) {
        entry.pending = null;
        entries.delete(key);
        publish(key, entry, EMPTY);
      }
    },
  };
}

export const queryCache = createQueryCache();
