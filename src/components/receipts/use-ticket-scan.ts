import { useEffect, useRef, useState } from "react";
import { toDay } from "@/lib/dates/format-date";
import { describeError } from "@/lib/errors/describe-error";
import type { NewTicket } from "@/lib/expenses/draft";
import type { Plan } from "@/lib/plans/plans";
import { reviewReceipt, type ReadExpense } from "@/lib/receipts/review";
import { cutTicket } from "@/lib/receipts/ticket-photo";
import { scanTicket } from "@/lib/receipts/tickets";
import { createClient } from "@/lib/supabase/client";

const IDLE = { reading: false, error: null };

/** Has the AI read a ticket. Only one at a time, and nobody waits for one that was cancelled. */
export function useTicketScan(
  { id, currency }: Pick<Plan, "id" | "currency">,
  onRead: (read: ReadExpense, ticket: NewTicket) => void,
) {
  const [state, setState] = useState<{ reading: boolean; error: string | null }>(IDLE);
  const current = useRef<AbortController | null>(null);

  function cancel() {
    current.current?.abort();
    current.current = null;
    setState(IDLE);
  }

  useEffect(() => {
    const holder = current;
    return () => holder.current?.abort();
  }, []);

  async function read(ticket: NewTicket) {
    cancel();
    const mine = new AbortController();
    current.current = mine;
    setState({ reading: true, error: null });
    try {
      const receipt = await scanTicket(createClient(), {
        planId: id,
        currency,
        photos: await cutTicket(ticket.photo),
        signal: mine.signal,
      });
      if (mine.signal.aborted) return;
      setState(IDLE);
      onRead(reviewReceipt(receipt, currency, toDay()), ticket);
    } catch (cause) {
      if (!mine.signal.aborted) setState({ reading: false, error: describeError(cause) });
    }
  }

  return { ...state, read, cancel };
}
