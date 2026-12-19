import { MAX_AMOUNT_MINOR } from "@/lib/expenses/expenses";
import { parseMoney } from "@/lib/money/parse-money";
import { decimalText } from "@/lib/money/format-money";
import { settleUp, type Transfer } from "@/lib/money/settle-up";
import { countedMembers, type Plan } from "@/lib/plans/plans";
import type { Settlement } from "./settlements";

/*
 * Who can do what with the payments of a Plan, so the screen only offers what works, and what the form
 * proposes. The database has the last word: it checks every one of these again.
 */

/**
 * Whether the person can say that a payment arrived: whoever received it does, because they are the one
 * who loses if it is not true. An admin answers for who has no account or is no longer in the Plan.
 */
export function answersFor({ me, members }: Pick<Plan, "me" | "members">, receiverId: string) {
  if (receiverId === me.id) return true;
  const receiver = members.find(({ id }) => id === receiverId);
  return (
    me.role === "admin" &&
    receiver !== undefined &&
    (receiver.userId === null || receiver.status !== "active")
  );
}

/** The payments that wait for this person's answer. */
export const settlementsToAnswer = (plan: Plan): Settlement[] =>
  plan.isArchived ? [] : plan.pendingSettlements.filter(({ toId }) => answersFor(plan, toId));

export const canAnswer = (plan: Plan, { status, toId }: Settlement): boolean =>
  status === "pending" && !plan.isArchived && answersFor(plan, toId);

/** One that waits, by whoever wrote it down. One that counts, by whoever received it. Admins, both. */
export function canCancel(
  { me, isArchived }: Pick<Plan, "me" | "isArchived">,
  { status, authorId, toId }: Settlement,
): boolean {
  if (isArchived || (status !== "pending" && status !== "confirmed")) return false;
  return me.role === "admin" || me.id === (status === "pending" ? authorId : toId);
}

/** Whoever paid or received it writes a payment down, or an admin. */
export const canRecord = (
  { me, isArchived }: Pick<Plan, "me" | "isArchived">,
  { from, to }: Pick<Transfer, "from" | "to">,
): boolean => !isArchived && (me.role === "admin" || me.id === from || me.id === to);

/** The payments that leave everybody even, with those of this person first. */
export function missingTransfers({ me, members }: Pick<Plan, "me" | "members">): Transfer[] {
  const transfers = settleUp(members);
  const isMine = ({ from, to }: Transfer) => from === me.id || to === me.id;
  return [...transfers.filter(isMine), ...transfers.filter((transfer) => !isMine(transfer))];
}

// ── The form ────────────────────────────────────────────────────────────────────────────────────

export type SettlementDraft = Readonly<{
  fromId: string;
  toId: string;
  /** As it was typed. Null while the amount is still the proposed one. */
  amount: string | null;
}>;

/** What the form starts with: the first payment that is missing. Null when there is nobody to pay. */
export function newSettlementDraft(plan: Plan): SettlementDraft | null {
  const transfer = missingTransfers(plan).find((missing) => canRecord(plan, missing));
  if (transfer) return { fromId: transfer.from, toId: transfer.to, amount: null };
  const other = countedMembers(plan).find(({ id }) => id !== plan.me.id);
  return other ? { fromId: plan.me.id, toId: other.id, amount: null } : null;
}

/**
 * Changes one of the two sides. Choosing who was on the other side swaps them, and somebody who is not an
 * admin always stays in the payment.
 */
export function withSide(
  { me }: Pick<Plan, "me">,
  draft: SettlementDraft,
  side: "fromId" | "toId",
  memberId: string,
): SettlementDraft {
  const otherSide = side === "fromId" ? "toId" : "fromId";
  let other = draft[otherSide] === memberId ? draft[side] : draft[otherSide];
  if (me.role !== "admin" && memberId !== me.id) other = me.id;
  return { ...draft, [side]: memberId, [otherSide]: other };
}

export type SettlementReading = {
  /** What the field shows. */
  amountText: string;
  /** Null while it cannot be saved: see `problem`. */
  amountMinor: number | null;
  problem: "missing" | "unreadable" | "too_large" | null;
  /** What is missing between the two. Zero: nothing. */
  owedMinor: number;
  /** Another payment between the same people that waits for an answer. */
  waiting: Settlement | undefined;
};

export function readSettlementDraft(
  plan: Plan,
  { fromId, toId, amount }: SettlementDraft,
): SettlementReading {
  const owedMinor =
    settleUp(plan.members).find(({ from, to }) => from === fromId && to === toId)?.amountMinor ?? 0;
  const amountText = amount ?? (owedMinor > 0 ? decimalText(owedMinor, plan.currency) : "");
  const parsed = parseMoney(amountText, plan.currency);
  const problem =
    amountText.trim() === "" || parsed === 0
      ? "missing"
      : parsed === null
        ? "unreadable"
        : parsed > MAX_AMOUNT_MINOR
          ? "too_large"
          : null;
  return {
    amountText,
    amountMinor: problem === null ? parsed : null,
    problem,
    owedMinor,
    waiting: plan.pendingSettlements.find(
      (settlement) => settlement.fromId === fromId && settlement.toId === toId,
    ),
  };
}
