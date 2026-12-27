import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Plan } from "@/lib/plans/plans";
import { stopReading } from "./read-once";
import { readTicket } from "./read-ticket";
import type { Receipt } from "./receipt";
import { scanTicket } from "./tickets";
import { unsavedTickets } from "./unsaved-tickets";

vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("./ticket-photo", () => ({ cutTicket: async (photo: Blob) => [photo] }));
vi.mock("./tickets", () => ({ scanTicket: vi.fn() }));

const RECEIPT: Receipt = {
  is_receipt: true,
  shop: "Tacos Don Beto",
  date: "2026-12-18",
  currency: null,
  items: [],
  tax_added: 0,
  tip: 0,
  discount: 0,
  total: 220,
  category: "food",
  doubtful: [],
};
const plan = { id: "playa", currency: "MXN", me: { id: "ana" } } as Plan;
const scan = vi.mocked(scanTicket);
const kept = () => unsavedTickets.read().get("ana");

let number = 0;
const newTicket = () => ({ id: `ticket-${(number += 1)}`, photo: new Blob(["photo"]) });

beforeEach(async () => {
  scan.mockReset();
  await unsavedTickets.clear();
});

describe("readTicket", () => {
  it("keeps the photo from the start, and what was read once it is", async () => {
    const ticket = newTicket();
    let finish: (receipt: Receipt) => void = () => undefined;
    scan.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const reading = readTicket(plan, ticket);
    expect(kept()).toMatchObject({ ticket });
    expect(kept()?.read).toBeUndefined();
    await vi.waitFor(() => expect(scan).toHaveBeenCalledTimes(1));

    // Asked for again meanwhile, from the draft: it is the same reading.
    const again = readTicket(plan, ticket);
    finish(RECEIPT);
    const read = await reading;
    expect(read.draft).toMatchObject({ amount: "220", description: "Tacos Don Beto" });
    expect(await again).toBe(read);
    expect(kept()).toMatchObject({ ticket, read });
    expect(scan).toHaveBeenCalledTimes(1);
  });

  it("keeps the photo when it fails, to try again", async () => {
    const ticket = newTicket();
    scan.mockRejectedValueOnce(new Error("scan_busy")).mockResolvedValueOnce(RECEIPT);
    await expect(readTicket(plan, ticket)).rejects.toThrow("scan_busy");
    expect(kept()).toMatchObject({ ticket });
    await readTicket(plan, ticket);
    expect(kept()?.read?.draft.amount).toBe("220");
  });

  it("forgets a photo that is not of a ticket, unless it is part of an expense", async () => {
    scan.mockRejectedValue(new Error("not_a_receipt"));
    await expect(readTicket(plan, newTicket())).rejects.toThrow("not_a_receipt");
    expect(kept()).toBeUndefined();

    const ticket = newTicket();
    const form = { expenseId: "expense-1" } as NonNullable<ReturnType<typeof kept>>["form"];
    unsavedTickets.change("ana", () => ({ ticket, form }));
    await expect(readTicket(plan, ticket)).rejects.toThrow("not_a_receipt");
    expect(kept()).toMatchObject({ ticket, form });
  });

  it("does not bring back one that was discarded meanwhile", async () => {
    const ticket = newTicket();
    scan.mockImplementation(async () => {
      unsavedTickets.remove("ana");
      return RECEIPT;
    });
    await readTicket(plan, ticket);
    expect(kept()).toBeUndefined();
    stopReading(ticket.id);
  });
});
