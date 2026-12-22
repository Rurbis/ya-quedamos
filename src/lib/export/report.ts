import { toDay } from "@/lib/dates/format-date";
import { CATEGORY_NAMES } from "@/lib/expenses/categories";
import { SPLIT_NAMES } from "@/lib/expenses/describe-expense";
import type { Expense } from "@/lib/expenses/expenses";
import { settleUp } from "@/lib/money/settle-up";
import type { Member, Plan } from "@/lib/plans/plans";
import type { Settlement } from "@/lib/settlements/settlements";

/*
 * Everything a file of a Plan says, already in words, so the Excel and the PDF say the same
 * (SPEC-insights §3). The names are the real ones, also the person's own, because the file is shared.
 * The balances are those of the database; what each person paid and what falls on them is the sum of the
 * expenses, and both agree.
 */

export type ReportPerson = {
  memberId: string;
  name: string;
  /** Why they stand apart: "Sin cuenta", "Salió del Plan". Empty for most. */
  note: string;
  /** What they paid of the expenses. */
  paidMinor: number;
  /** What falls on them of the expenses. */
  partMinor: number;
  /** The confirmed payments they made to others, and those they received. */
  sentMinor: number;
  receivedMinor: number;
  /** Positive: others owe them. Negative: they owe. */
  balanceMinor: number;
};

export type ReportExpense = {
  day: string;
  description: string;
  category: string;
  amountMinor: number;
  /** "Ana" or "Ana y Luis". */
  paidBy: string;
  method: string;
  notes: string;
  /** Everybody who paid or takes a part, in order of arrival. */
  shares: { name: string; paidMinor: number; partMinor: number }[];
};

export type ReportPayment = {
  day: string;
  from: string;
  to: string;
  amountMinor: number;
  status: string;
  /** Only the confirmed ones change the balances. */
  counts: boolean;
};

export type Report = {
  planName: string;
  emoji: string;
  currency: string;
  /** When the file was made. */
  day: string;
  totalMinor: number;
  people: ReportPerson[];
  /** The payments that would leave everybody even. */
  transfers: { from: string; to: string; amountMinor: number }[];
  /** The first one first. */
  expenses: ReportExpense[];
  payments: ReportPayment[];
};

const NOTES: Readonly<Record<Exclude<Member["status"], "active">, string>> = {
  left: "Salió del Plan",
  removed: "Ya no está en el Plan",
  deleted: "Borró su cuenta",
};

function noteOf({ status, userId }: Member): string {
  if (status !== "active") return NOTES[status];
  return userId === null ? "Sin cuenta" : "";
}

const STATUS_NAMES: Readonly<Record<Settlement["status"], string>> = {
  confirmed: "Confirmado",
  pending: "Falta confirmarlo",
  rejected: "No se confirmó",
};

const LIST = new Intl.ListFormat("es", { style: "long", type: "conjunction" });

/** Two people with the same name are told apart by a number: a file has no photos. */
function namesOf(members: readonly Member[]): Map<string, string> {
  const seen = new Map<string, number>();
  const names = new Map<string, string>();
  for (const { id, name } of members) {
    const times = (seen.get(name) ?? 0) + 1;
    seen.set(name, times);
    names.set(id, times === 1 ? name : `${name} (${times})`);
  }
  return names;
}

const byDay = (a: Expense, b: Expense) =>
  a.spentOn.localeCompare(b.spentOn) ||
  a.createdAt.localeCompare(b.createdAt) ||
  a.id.localeCompare(b.id);

export function buildReport({
  plan,
  expenses,
  settlements,
  today,
}: Readonly<{
  plan: Pick<Plan, "name" | "emoji" | "currency" | "members">;
  expenses: readonly Expense[];
  settlements: readonly Settlement[];
  today: string;
}>): Report {
  const names = namesOf(plan.members);
  const nameOf = (memberId: string) => names.get(memberId) ?? "Alguien";
  const order = new Map(plan.members.map(({ id }, index) => [id, index]));
  const inOrder = (a: string, b: string) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity);

  const sums = new Map(
    plan.members.map(({ id }) => [id, { paid: 0, part: 0, sent: 0, received: 0 }]),
  );
  const sumOf = (memberId: string) => {
    let sum = sums.get(memberId);
    if (!sum) {
      sum = { paid: 0, part: 0, sent: 0, received: 0 };
      sums.set(memberId, sum);
    }
    return sum;
  };

  const sorted = expenses.toSorted(byDay);
  for (const { payers, split } of sorted) {
    for (const { memberId, amountMinor } of payers) sumOf(memberId).paid += amountMinor;
    for (const { memberId, amountMinor } of split) sumOf(memberId).part += amountMinor;
  }
  for (const { fromId, toId, amountMinor, status } of settlements) {
    if (status !== "confirmed") continue;
    sumOf(fromId).sent += amountMinor;
    sumOf(toId).received += amountMinor;
  }

  const people = plan.members
    .map((member) => {
      const { paid, part, sent, received } = sumOf(member.id);
      return {
        memberId: member.id,
        name: nameOf(member.id),
        note: noteOf(member),
        paidMinor: paid,
        partMinor: part,
        sentMinor: sent,
        receivedMinor: received,
        balanceMinor: member.balanceMinor,
      };
    })
    .filter(
      (person, index) =>
        plan.members[index]?.status === "active" ||
        [
          person.paidMinor,
          person.partMinor,
          person.sentMinor,
          person.receivedMinor,
          person.balanceMinor,
        ].some((amount) => amount !== 0),
    );

  return {
    planName: plan.name,
    emoji: plan.emoji,
    currency: plan.currency,
    day: today,
    totalMinor: sorted.reduce((total, { amountMinor }) => total + amountMinor, 0),
    people,
    transfers: settleUp(plan.members).map(({ from, to, amountMinor }) => ({
      from: nameOf(from),
      to: nameOf(to),
      amountMinor,
    })),
    expenses: sorted.map((expense) => {
      const ids = [
        ...new Set([
          ...expense.payers.map(({ memberId }) => memberId),
          ...expense.split.map(({ memberId }) => memberId),
        ]),
      ].toSorted(inOrder);
      return {
        day: expense.spentOn,
        description: expense.description,
        category: CATEGORY_NAMES[expense.category],
        amountMinor: expense.amountMinor,
        paidBy: LIST.format(
          expense.payers
            .map(({ memberId }) => memberId)
            .toSorted(inOrder)
            .map(nameOf),
        ),
        method: SPLIT_NAMES[expense.method],
        notes: expense.notes ?? "",
        shares: ids.map((memberId) => ({
          name: nameOf(memberId),
          paidMinor: expense.payers.find((payer) => payer.memberId === memberId)?.amountMinor ?? 0,
          partMinor: expense.split.find((part) => part.memberId === memberId)?.amountMinor ?? 0,
        })),
      };
    }),
    payments: settlements.map(({ fromId, toId, amountMinor, status, createdAt }) => ({
      day: toDay(new Date(createdAt)),
      from: nameOf(fromId),
      to: nameOf(toId),
      amountMinor,
      status: STATUS_NAMES[status],
      counts: status === "confirmed",
    })),
  };
}

/** Control characters, and those systems do not take in a file name. */
const isForbidden = (char: string) => {
  const code = char.codePointAt(0) ?? 0;
  return code < 0x20 || (code >= 0x7f && code < 0xa0) || '<>:"/\\|?*'.includes(char);
};

/** "Ya Quedamos - Viaje a Oaxaca - 2026-12-21.xlsx", with what no system takes out. */
export function fileName(planName: string, day: string, extension: "xlsx" | "pdf"): string {
  const clean = Array.from(planName, (char) => (isForbidden(char) ? " " : char))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const short = Array.from(clean)
    .slice(0, 60)
    .join("")
    .replace(/[\s.]+$/, "");
  return `Ya Quedamos - ${short || "Plan"} - ${day}.${extension}`;
}
