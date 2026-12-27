import { newDraft, type ExpenseDraft, type NewTicket } from "@/lib/expenses/draft";
import type { Frequency } from "@/lib/recurring/schedule";
import type { Hints, ReadExpense } from "./review";

/*
 * The form of a new expense that came from a ticket, as it is kept on the device until it is saved
 * (unsaved-tickets.ts), and how it is opened again: days later the Plan may have other people.
 */

export type KeptForm = Readonly<{
  /** Its photo goes apart: it is the ticket. */
  draft: Omit<ExpenseDraft, "ticket">;
  /** Null: nothing in it was read by the AI. */
  hints: Hints | null;
  /** The photo that the AI already read, which may not be the one it has now. */
  readTicketId: string | null;
  repeats: Frequency | null;
  /** Who could take part when it was filled in. */
  people: readonly string[];
  /** Always the same: saving it again after a lost answer does not repeat the expense. */
  expenseId: string;
}>;

/** What a new expense starts from: its photo, what the AI read in it and what was already changed. */
export type ExpenseStart = Readonly<{
  ticket: NewTicket | null;
  read?: ReadExpense;
  form?: KeptForm;
}>;

export type NewForm = Omit<KeptForm, "draft"> & Readonly<{ draft: ExpenseDraft }>;

/** What could not be read does not erase what they had typed. */
export const withReading = (draft: ExpenseDraft, read: ReadExpense): ExpenseDraft => ({
  ...draft,
  ...read.draft,
  amount: read.draft.amount || draft.amount,
  description: read.draft.description || draft.description,
});

/** Without those who left the Plan meanwhile. Those who came in are added by the form itself. */
function withoutAbsent(form: KeptForm, me: string, people: readonly string[]): KeptForm {
  const { draft } = form;
  const here = (id: string) => people.includes(id);
  return {
    ...form,
    people: form.people.filter(here),
    draft: {
      ...draft,
      payerId: here(draft.payerId) ? draft.payerId : me,
      included: draft.included.filter(here),
      items: draft.items.map((item) => ({ ...item, memberIds: item.memberIds.filter(here) })),
    },
  };
}

/** The form of a new expense: empty, with what the AI read or just as it was left. */
export function startForm(
  start: ExpenseStart | undefined,
  { me, people, today }: { me: string; people: readonly string[]; today: string },
): NewForm {
  const ticket = start?.ticket ?? null;
  const empty = newDraft(me, people, today);
  const kept = start?.form && withoutAbsent(start.form, me, people);
  const form: NewForm = kept
    ? // Over an empty one: a newer version of the app may have fields that the kept one does not.
      { ...kept, draft: { ...empty, ...kept.draft, ticket } }
    : {
        draft: { ...empty, ticket },
        hints: null,
        readTicketId: null,
        repeats: null,
        people,
        expenseId: crypto.randomUUID(),
      };
  // It may have been read after the form was closed.
  if (!ticket || !start?.read || form.readTicketId === ticket.id) return form;
  return {
    ...form,
    draft: withReading(form.draft, start.read),
    hints: start.read.hints,
    readTicketId: ticket.id,
  };
}
