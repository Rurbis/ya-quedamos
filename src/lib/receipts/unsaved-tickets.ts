import type { ExpenseStart } from "./kept-form";
import { ticketStorage } from "./ticket-storage";

/*
 * The tickets that were photographed and are not an expense yet, so that nobody spends another reading
 * on them (SPEC-receipts §3). One for each person and Plan, under the id of their membership. They live
 * only on this device: signing out erases them.
 */

export type UnsavedTicket = ExpenseStart &
  Readonly<{
    /** When it was last changed, in milliseconds. */
    savedAt: number;
  }>;

export type UnsavedTickets = ReadonlyMap<string, UnsavedTicket>;

/** Where they stay when the app closes. */
export type TicketStorage = {
  readAll: () => Promise<UnsavedTickets>;
  write: (memberId: string, ticket: UnsavedTicket) => Promise<void>;
  remove: (memberId: string) => Promise<void>;
  clear: () => Promise<void>;
};

export const KEPT_DAYS = 30;

export function createUnsavedTickets(storage: TicketStorage, now: () => number = Date.now) {
  let tickets: UnsavedTickets = new Map();
  const listeners = new Set<() => void>();
  /** Everything that touches the storage, in order: a late write never brings back what was erased. */
  let queue: Promise<unknown> = Promise.resolve();
  let changes = 0;
  /** Without storage, as in some private windows, they last as long as the app stays open. */
  let isBroken = false;

  function publish(next: UnsavedTickets) {
    tickets = next;
    for (const listener of listeners) listener();
  }

  function enqueue<T>(task: () => Promise<T>): Promise<T | undefined> {
    const result = queue.then(async () => {
      if (isBroken) return undefined;
      try {
        return await task();
      } catch {
        isBroken = true;
        return undefined;
      }
    });
    queue = result;
    return result;
  }

  function change(
    memberId: string,
    update: (kept: UnsavedTicket | undefined) => ExpenseStart | undefined,
  ): void {
    const kept = tickets.get(memberId);
    const next = update(kept);
    if (next === kept) return;
    changes += 1;
    const others = [...tickets].filter(([id]) => id !== memberId);
    if (next) {
      const ticket = { ...next, savedAt: now() };
      publish(new Map([...others, [memberId, ticket]]));
      void enqueue(() => storage.write(memberId, ticket));
    } else {
      publish(new Map(others));
      void enqueue(() => storage.remove(memberId));
    }
  }

  return {
    read: () => tickets,

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Brings what was kept before the app was closed, or from another tab. Never rejects. */
    async load(): Promise<void> {
      const before = changes;
      const stored = await enqueue(storage.readAll);
      // Whatever changed here meanwhile is newer.
      if (!stored || changes !== before) return;
      const oldest = now() - KEPT_DAYS * 86_400_000;
      const fresh = [...stored].filter(([, { savedAt }]) => savedAt >= oldest);
      for (const [memberId, { savedAt }] of stored) {
        if (savedAt < oldest) void enqueue(() => storage.remove(memberId));
      }
      // The same one stays the same object: its photo does not have to be drawn again.
      publish(
        new Map(
          fresh.map(([memberId, ticket]) => {
            const known = tickets.get(memberId);
            return [memberId, known?.savedAt === ticket.savedAt ? known : ticket];
          }),
        ),
      );
    },

    /** Keeps what `update` returns, or forgets the ticket when it returns nothing. */
    change,

    remove: (memberId: string) => change(memberId, () => undefined),

    /** Everything on this device, whoever it belongs to. */
    async clear(): Promise<void> {
      changes += 1;
      publish(new Map());
      await enqueue(storage.clear);
    },
  };
}

export const unsavedTickets = createUnsavedTickets(ticketStorage);
