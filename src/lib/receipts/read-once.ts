import type { ReadExpense } from "./review";

/*
 * Each photo is read once, however many times it is asked for while the app is open. The screen that
 * asked may be gone when the answer comes, and by then the reading is already spent.
 */

type Reading = Readonly<{ read: Promise<ReadExpense>; controller: AbortController }>;

const readings = new Map<string, Reading>();

/** The same answer for the same photo. One that failed can be asked for again. */
export function readOnce(
  ticketId: string,
  ask: (signal: AbortSignal) => Promise<ReadExpense>,
): Promise<ReadExpense> {
  const known = readings.get(ticketId);
  if (known) return known.read;
  const controller = new AbortController();
  const reading: Reading = {
    controller,
    read: ask(controller.signal).catch((cause: unknown) => {
      if (readings.get(ticketId) === reading) readings.delete(ticketId);
      throw cause;
    }),
  };
  readings.set(ticketId, reading);
  return reading.read;
}

/** Only when somebody says that they do not want it. */
export function stopReading(ticketId: string): void {
  readings.get(ticketId)?.controller.abort();
  readings.delete(ticketId);
}
