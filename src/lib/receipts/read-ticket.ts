import { toDay } from "@/lib/dates/format-date";
import type { NewTicket } from "@/lib/expenses/draft";
import type { Plan } from "@/lib/plans/plans";
import { createClient } from "@/lib/supabase/client";
import { readOnce } from "./read-once";
import { reviewReceipt, type ReadExpense } from "./review";
import { cutTicket } from "./ticket-photo";
import { scanTicket } from "./tickets";
import { unsavedTickets } from "./unsaved-tickets";

/**
 * Has the AI read a ticket, and keeps the photo and what it read until there is an expense: closing the
 * screen that asked, or the whole app once it is read, loses nothing.
 */
export async function readTicket(
  { id, currency, me }: Pick<Plan, "id" | "currency" | "me">,
  ticket: NewTicket,
): Promise<ReadExpense> {
  const isThis = (kept: { ticket: NewTicket | null } | undefined) => kept?.ticket?.id === ticket.id;
  unsavedTickets.change(me.id, (kept) => (isThis(kept) ? kept : { ticket }));
  try {
    const read = await readOnce(ticket.id, async (signal) => {
      const photos = await cutTicket(ticket.photo);
      const receipt = await scanTicket(createClient(), { planId: id, currency, photos, signal });
      return reviewReceipt(receipt, currency, toDay());
    });
    unsavedTickets.change(me.id, (kept) => (kept && isThis(kept) ? { ...kept, read } : kept));
    return read;
  } catch (error) {
    if (error instanceof Error && error.message === "not_a_receipt") {
      // There is nothing to come back to, unless it is part of an expense they are filling in.
      unsavedTickets.change(me.id, (kept) => (isThis(kept) && !kept?.form ? undefined : kept));
    }
    throw error;
  }
}
