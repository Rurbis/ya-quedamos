import { describe, expect, it } from "vitest";
import { newDraft } from "@/lib/expenses/draft";
import { newItem } from "@/lib/expenses/items";
import { startForm, withReading, type KeptForm } from "./kept-form";
import type { ReadExpense } from "./review";

const TODAY = "2026-12-27";
const ticket = { id: "ticket-1", photo: new Blob(["photo"]) };
const read: ReadExpense = {
  draft: {
    amount: "220",
    description: "Tacos Don Beto",
    category: "food",
    spentOn: "2026-12-18",
    items: [newItem({ name: "Tacos", amountMinor: 20_000, memberIds: [] })],
    extras: { tip: 2_000 },
  },
  hints: { description: "El nombre del lugar no se leía bien." },
};
const context = (...people: string[]) => ({ me: "ana", people, today: TODAY });

const keptForm = (changes: Partial<KeptForm["draft"]> = {}): KeptForm => ({
  draft: { ...newDraft("ana", ["ana", "luis"], "2026-12-20"), ...changes },
  hints: { amount: "Revisa el total" },
  readTicketId: "ticket-1",
  repeats: "monthly",
  people: ["ana", "luis"],
  expenseId: "expense-1",
});

describe("startForm", () => {
  it("is empty without a ticket", () => {
    const form = startForm(undefined, context("ana", "luis"));
    expect(form).toMatchObject({ hints: null, readTicketId: null, repeats: null });
    expect(form.draft).toEqual(newDraft("ana", ["ana", "luis"], TODAY));
    expect(form.expenseId).not.toBe(startForm(undefined, context("ana")).expenseId);
  });

  it("has the photo of a ticket that nobody read", () => {
    const form = startForm({ ticket }, context("ana"));
    expect(form.draft).toEqual({ ...newDraft("ana", ["ana"], TODAY), ticket });
    expect(form).toMatchObject({ hints: null, readTicketId: null });
  });

  it("is filled in with what the AI read", () => {
    const form = startForm({ ticket, read }, context("ana", "luis"));
    expect(form.draft).toMatchObject({ ...read.draft, ticket, included: ["ana", "luis"] });
    expect(form).toMatchObject({ hints: read.hints, readTicketId: "ticket-1" });
  });

  it("opens just as it was left", () => {
    const form = keptForm({ amount: "180", notes: "Cumpleaños" });
    // What was read is already in it: it does not erase what they changed afterwards.
    expect(startForm({ ticket, read, form }, context("ana", "luis"))).toEqual({
      ...form,
      draft: { ...form.draft, ticket },
    });
  });

  it("takes what was read after it was closed", () => {
    const form = { ...keptForm({ notes: "Cumpleaños" }), hints: null, readTicketId: null };
    expect(startForm({ ticket, read, form }, context("ana", "luis"))).toMatchObject({
      draft: { amount: "220", notes: "Cumpleaños" },
      hints: read.hints,
      readTicketId: "ticket-1",
      expenseId: "expense-1",
    });
  });

  it("leaves out those who are no longer in the Plan", () => {
    const form = keptForm({
      payerId: "luis",
      items: [
        newItem({ name: "Tacos", amountMinor: 100, memberIds: ["ana", "luis"] }),
        newItem({ name: "Agua", amountMinor: 50, memberIds: ["luis"] }),
      ],
    });
    const { draft, people } = startForm({ ticket, form }, context("ana", "sofia"));
    expect(draft.payerId).toBe("ana");
    expect(draft.included).toEqual(["ana"]);
    expect(draft.items.map(({ memberIds }) => memberIds)).toEqual([["ana"], []]);
    // Sofía was not there: the form adds her, like anybody who comes in while it is open.
    expect(people).toEqual(["ana"]);
  });

  it("fills in what an older version of the app did not keep", () => {
    const { draft } = keptForm();
    const older = Object.fromEntries(Object.entries(draft).filter(([key]) => key !== "notes"));
    const form = { ...keptForm(), draft: older as KeptForm["draft"] };
    expect(startForm({ ticket, form }, context("ana", "luis")).draft.notes).toBe("");
  });
});

describe("withReading", () => {
  it("does not erase what they typed with what could not be read", () => {
    const typed = { ...newDraft("ana", ["ana"], TODAY), amount: "50", description: "Cena" };
    const blank = { ...read, draft: { ...read.draft, amount: "", description: "" } };
    expect(withReading(typed, blank)).toMatchObject({ amount: "50", description: "Cena" });
    expect(withReading(typed, read)).toMatchObject({
      amount: "220",
      description: "Tacos Don Beto",
    });
  });
});
