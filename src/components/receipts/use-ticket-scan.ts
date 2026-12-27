import { useRef, useState } from "react";
import { describeError } from "@/lib/errors/describe-error";
import type { NewTicket } from "@/lib/expenses/draft";
import { findSameTicket, type Expense } from "@/lib/expenses/expenses";
import type { Plan } from "@/lib/plans/plans";
import { stopReading } from "@/lib/receipts/read-once";
import { readTicket } from "@/lib/receipts/read-ticket";
import type { ReadExpense } from "@/lib/receipts/review";
import { createClient } from "@/lib/supabase/client";

type ScanState = {
  reading: boolean;
  error: string | null;
  /** The expense that already has this photo: it was not read, and it says so instead. */
  same: Expense | null;
};

const IDLE: ScanState = { reading: false, error: null, same: null };

/** Null also when it cannot be known: that is no reason to keep somebody from scanning. */
async function findSame(planId: string, { mark }: NewTicket): Promise<Expense | null> {
  if (!mark) return null;
  return findSameTicket(createClient(), planId, mark).catch(() => null);
}

/**
 * Has the AI read a ticket, unless its photo is already in the Plan. Only one at a time. What was asked
 * for goes on even if the screen closes, because it is already being spent: only `cancel` stops it.
 */
export function useTicketScan(
  plan: Pick<Plan, "id" | "currency" | "me">,
  {
    onRead,
    onFailed,
  }: {
    onRead: (read: ReadExpense, ticket: NewTicket) => void;
    onFailed?: () => void;
  },
) {
  const [state, setState] = useState(IDLE);
  /** The photo that is being read for somebody. */
  const current = useRef<NewTicket | null>(null);

  function finish(result: Partial<ScanState> = {}) {
    current.current = null;
    setState({ ...IDLE, ...result });
  }

  async function read(ticket: NewTicket, { evenIfSame = false } = {}) {
    current.current = ticket;
    setState({ ...IDLE, reading: true });
    const isWanted = () => current.current === ticket;
    try {
      const same = evenIfSame ? null : await findSame(plan.id, ticket);
      if (!isWanted()) return;
      if (same) return finish({ same });
      const answer = await readTicket(plan, ticket);
      if (!isWanted()) return;
      finish();
      onRead(answer, ticket);
    } catch (cause) {
      if (!isWanted()) return;
      finish({ error: describeError(cause) });
      onFailed?.();
    }
  }

  return {
    ...state,
    read,
    /** Forgets what it said about the last photo. */
    clear: () => setState(IDLE),
    cancel() {
      if (current.current) stopReading(current.current.id);
      finish();
    },
  };
}
