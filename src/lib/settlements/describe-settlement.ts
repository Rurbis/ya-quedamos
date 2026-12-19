import { nameOf, type Crowd } from "@/lib/expenses/describe-expense";
import { formatMoney } from "@/lib/money/format-money";
import type { Plan } from "@/lib/plans/plans";
import { answersFor, type SettlementReading } from "./settle-plan";
import type { AccountLine, Settlement } from "./settlements";

/*
 * Payments and balances in words. They always say who and to whom, from the point of view of whoever
 * reads, and never scold who owes (DESIGN.md → Voice).
 */

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type Sides = Pick<Settlement, "fromId" | "toId">;

/** "Le pagaste a Ana", "Luis te pagó" or "Luis le pagó a Ana". */
export function describePayment(crowd: Crowd, { fromId, toId }: Sides): string {
  if (fromId === crowd.me) return `Le pagaste a ${nameOf(crowd, toId)}`;
  if (toId === crowd.me) return `${nameOf(crowd, fromId)} te pagó`;
  return `${nameOf(crowd, fromId)} le pagó a ${nameOf(crowd, toId)}`;
}

/** The same, for a payment that is missing: "Le pagas a Ana", "Luis te paga" or "Luis le paga a Ana". */
export function describeMissingPayment(crowd: Crowd, { fromId, toId }: Sides): string {
  if (fromId === crowd.me) return `Le pagas a ${nameOf(crowd, toId)}`;
  if (toId === crowd.me) return `${nameOf(crowd, fromId)} te paga`;
  return `${nameOf(crowd, fromId)} le paga a ${nameOf(crowd, toId)}`;
}

/** Who has to answer, for "Falta que … lo confirme". */
function answererOf({ members }: Pick<Plan, "members">, receiverId: string): string {
  const receiver = members.find(({ id }) => id === receiverId);
  return receiver?.userId && receiver.status === "active" ? receiver.name : "un admin";
}

/** Where a payment stands: "Confirmado", "Falta que Ana lo confirme" or "Ana no lo confirmó". */
export function describeStatus(
  plan: Pick<Plan, "me" | "members">,
  crowd: Crowd,
  { status, toId, deciderId }: Settlement,
): string {
  switch (status) {
    case "pending":
      return answersFor(plan, toId)
        ? "Falta que lo confirmes"
        : `Falta que ${answererOf(plan, toId)} lo confirme`;
    case "confirmed":
      return "Confirmado";
    case "rejected":
      return deciderId === crowd.me
        ? "No lo confirmaste"
        : `${nameOf(crowd, deciderId ?? toId)} no lo confirmó`;
  }
}

/** "Lo registró Luis ayer, y lo confirmaste tú." */
export function describeHistory(
  crowd: Crowd,
  { status, authorId, deciderId }: Settlement,
  day: string,
): string {
  const recorded =
    authorId === crowd.me ? "Lo registraste" : `Lo registró ${nameOf(crowd, authorId)}`;
  if (status !== "confirmed" || deciderId === null || deciderId === authorId) {
    return `${recorded} ${day}.`;
  }
  const confirmed =
    deciderId === crowd.me ? "lo confirmaste tú" : `lo confirmó ${nameOf(crowd, deciderId)}`;
  return `${recorded} ${day}, y ${confirmed}.`;
}

/** What will happen when it is saved, before saving it. */
export function describeOutcome(plan: Pick<Plan, "me" | "members">, toId: string): string {
  if (toId === plan.me.id) return "Cuenta desde que lo guardes, porque tú lo recibiste.";
  if (answersFor(plan, toId)) {
    return "Cuenta desde que lo guardes, porque un admin responde por quien no tiene cuenta.";
  }
  return `Cuenta cuando ${answererOf(plan, toId)} lo confirme.`;
}

/** Under the amount: what it does to what is missing between the two. */
export function describeEffect(
  crowd: Crowd,
  { fromId, toId }: Sides,
  { amountMinor, owedMinor }: Pick<SettlementReading, "amountMinor" | "owedMinor">,
  currency: string,
): string {
  const money = (value: number) => formatMoney(value, currency);
  if (owedMinor === 0) {
    if (fromId === crowd.me)
      return `Según las cuentas, no te toca pagarle a ${nameOf(crowd, toId)}`;
    const receiver = toId === crowd.me ? "pagarte" : `pagarle a ${nameOf(crowd, toId)}`;
    return `Según las cuentas, a ${nameOf(crowd, fromId)} no le toca ${receiver}`;
  }
  if (amountMinor === null) return `Faltan ${money(owedMinor)}`;
  const left = owedMinor - amountMinor;
  if (left === 0) return "Con esto queda saldado";
  if (left > 0) return `Después de este pago faltarían ${money(left)}`;
  const favor = fromId === crowd.me ? "a tu favor" : `a favor de ${nameOf(crowd, fromId)}`;
  return `Son ${money(-left)} de más, que quedarían ${favor}`;
}

type Tone = "positive" | "negative" | "muted";

/** The right side of a member in the list: "te deben", "debe", "a mano". */
export function describeStanding(
  isMe: boolean,
  balanceMinor: number,
): { label: string; tone: Tone } {
  if (balanceMinor > 0) return { label: isMe ? "te deben" : "le deben", tone: "positive" };
  if (balanceMinor < 0) return { label: isMe ? "debes" : "debe", tone: "negative" };
  return { label: "a mano", tone: "muted" };
}

/** The same in a whole sentence: "Te deben $300.00", "Debe $300.00" or "Está a mano". */
export function describeTotal(isMe: boolean, balanceMinor: number, currency: string): string {
  if (balanceMinor === 0) return isMe ? "Estás a mano" : "Está a mano";
  const { label } = describeStanding(isMe, balanceMinor);
  return `${capitalize(label)} ${formatMoney(Math.abs(balanceMinor), currency)}`;
}

/** One line of somebody's account: what it was, where it comes from and what it did to their balance. */
export function describeAccountLine(
  crowd: Crowd,
  memberId: string,
  line: AccountLine,
  currency: string,
): { title: string; detail: string | null; label: string; tone: Tone } {
  const isMe = memberId === crowd.me;
  if (line.kind === "settlement") {
    const paid = line.netMinor > 0;
    const sides = paid
      ? { fromId: memberId, toId: line.otherId }
      : { fromId: line.otherId, toId: memberId };
    return {
      title: describePayment(crowd, sides),
      detail: null,
      label: paid ? (isMe ? "pagaste" : "pagó") : isMe ? "recibiste" : "recibió",
      tone: paid ? "positive" : "negative",
    };
  }

  const { paidMinor, partMinor, netMinor } = line;
  const paid = `${isMe ? "Pagaste" : "Pagó"} ${formatMoney(paidMinor, currency)}`;
  const part = `${isMe ? "te" : "le"} tocan ${formatMoney(partMinor, currency)}`;
  const detail = paidMinor === 0 ? capitalize(part) : `${paid}, ${part}`;
  const label =
    netMinor > 0
      ? isMe
        ? "prestaste"
        : "prestó"
      : netMinor < 0
        ? isMe
          ? "debes"
          : "debe"
        : "a mano";
  return {
    title: line.description,
    detail,
    label,
    tone: netMinor > 0 ? "positive" : netMinor < 0 ? "negative" : "muted",
  };
}
