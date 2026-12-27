import { describe, expect, it, vi } from "vitest";
import {
  KEPT_DAYS,
  createUnsavedTickets,
  type TicketStorage,
  type UnsavedTicket,
} from "./unsaved-tickets";

const NOW = Date.UTC(2026, 11, 27, 12);
const ticket = (id: string) => ({ ticket: { id, photo: new Blob([id]) } });
const kept = (id: string, daysAgo = 0): UnsavedTicket => ({
  ...ticket(id),
  savedAt: NOW - daysAgo * 86_400_000,
});

/** What the device keeps, slow on purpose: a change never waits for it. */
function memory(initial: Record<string, UnsavedTicket> = {}) {
  const saved = new Map(Object.entries(initial));
  const later = <T>(action: () => T) =>
    new Promise<T>((resolve) => setTimeout(() => resolve(action()), 1));
  const storage: TicketStorage = {
    readAll: () => later(() => new Map(saved)),
    write: (id, value) => later(() => void saved.set(id, value)),
    remove: (id) => later(() => void saved.delete(id)),
    clear: () => later(() => saved.clear()),
  };
  return { saved, storage };
}

const idsOf = (tickets: ReadonlyMap<string, UnsavedTicket>) =>
  [...tickets].map(([memberId, { ticket: photo }]) => [memberId, photo?.id]);

describe("the tickets that are not an expense yet", () => {
  it("come back when the app opens again, one for each Plan", async () => {
    const { storage, saved } = memory();
    const before = createUnsavedTickets(storage, () => NOW);
    before.change("ana-in-playa", () => ticket("tacos"));
    before.change("ana-in-depa", () => ticket("super"));
    before.change("ana-in-playa", (current) => ({ ...current, ...ticket("cena") }));
    await before.load();
    expect(saved.get("ana-in-playa")).toEqual(kept("cena"));

    const after = createUnsavedTickets(storage, () => NOW);
    expect(after.read().size).toBe(0);
    await after.load();
    expect(idsOf(after.read())).toEqual(idsOf(before.read()));
  });

  it("tell the screen, and stay the same while nothing changes", async () => {
    const { storage } = memory({ ana: kept("tacos") });
    const tickets = createUnsavedTickets(storage, () => NOW);
    const listener = vi.fn();
    const stop = tickets.subscribe(listener);
    await tickets.load();
    const first = tickets.read().get("ana");
    await tickets.load();
    expect(tickets.read().get("ana")).toBe(first);
    tickets.change("ana", (current) => current);
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    tickets.remove("ana");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("are not brought back by something that was on its way", async () => {
    const { storage, saved } = memory({ ana: kept("tacos") });
    const tickets = createUnsavedTickets(storage, () => NOW);
    const loading = tickets.load();
    tickets.change("ana", () => ticket("cena"));
    tickets.remove("ana");
    await loading;
    expect(tickets.read().size).toBe(0);
    await tickets.load();
    expect(saved.size).toBe(0);
  });

  it("are forgotten after a while", async () => {
    const { storage, saved } = memory({
      old: kept("tacos", KEPT_DAYS + 1),
      recent: kept("cena", KEPT_DAYS - 1),
    });
    const tickets = createUnsavedTickets(storage, () => NOW);
    await tickets.load();
    expect(idsOf(tickets.read())).toEqual([["recent", "cena"]]);
    await tickets.load();
    expect([...saved.keys()]).toEqual(["recent"]);
  });

  it("are erased all together", async () => {
    const { storage, saved } = memory({ ana: kept("tacos"), luis: kept("cena") });
    const tickets = createUnsavedTickets(storage, () => NOW);
    await tickets.load();
    await tickets.clear();
    expect(tickets.read().size).toBe(0);
    expect(saved.size).toBe(0);
  });

  it("last while the app is open when the device keeps nothing", async () => {
    const refuse = () => Promise.reject(new Error("storage_failed"));
    const tickets = createUnsavedTickets(
      { readAll: refuse, write: refuse, remove: refuse, clear: refuse },
      () => NOW,
    );
    tickets.change("ana", () => ticket("tacos"));
    await tickets.load();
    expect(idsOf(tickets.read())).toEqual([["ana", "tacos"]]);
    await expect(tickets.clear()).resolves.toBeUndefined();
  });
});
