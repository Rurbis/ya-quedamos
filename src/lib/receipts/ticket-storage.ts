import type { ExpenseStart } from "./kept-form";
import type { TicketStorage, UnsavedTicket } from "./unsaved-tickets";

/*
 * IndexedDB, because a photo does not fit in localStorage. The photos go as bytes: a private window of
 * Safari refuses to keep files.
 */

const DATABASE = "ya-quedamos";
const TICKETS = "unsaved-tickets";

type Stored = Omit<UnsavedTicket, "ticket"> & {
  memberId: string;
  ticket: { id: string; mark: string | undefined; photo: ArrayBuffer } | null;
};

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TICKETS, { keyPath: "memberId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("storage_failed"));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(TICKETS, mode);
      const request = ask(transaction.objectStore(TICKETS));
      transaction.oncomplete = () => resolve(request.result);
      // Also when the disk is full.
      transaction.onabort = () => reject(transaction.error ?? new Error("storage_failed"));
    });
  } finally {
    database.close();
  }
}

const toBytes = async (ticket: ExpenseStart["ticket"]): Promise<Stored["ticket"]> =>
  ticket && { id: ticket.id, mark: ticket.mark, photo: await ticket.photo.arrayBuffer() };

const fromBytes = (ticket: Stored["ticket"]): ExpenseStart["ticket"] =>
  ticket && {
    id: ticket.id,
    ...(ticket.mark && { mark: ticket.mark }),
    photo: new Blob([ticket.photo], { type: "image/jpeg" }),
  };

export const ticketStorage: TicketStorage = {
  async readAll() {
    const all = await run<Stored[]>("readonly", (store) => store.getAll());
    return new Map(
      all.map(({ memberId, ticket, ...rest }) => [
        memberId,
        { ...rest, ticket: fromBytes(ticket) },
      ]),
    );
  },
  async write(memberId, { ticket, ...rest }) {
    const stored: Stored = { ...rest, memberId, ticket: await toBytes(ticket) };
    await run("readwrite", (store) => store.put(stored));
  },
  remove: (memberId) => run("readwrite", (store) => store.delete(memberId)),
  clear: () => run("readwrite", (store) => store.clear()),
};
