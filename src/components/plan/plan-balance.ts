import type { TicketMood } from "@/components/brand/ticket";
import type { AmountTone } from "@/components/ui/amount";
import { countMissingPayments, countedMembers, type Plan } from "@/lib/plans/plans";
import { settlementsToAnswer } from "@/lib/settlements/settle-plan";

/** A balance in words. Positive: others owe you. Negative: you owe. Zero: everyone is even. */
export function describeBalance(amountMinor: number): { label: string; tone: AmountTone } {
  if (amountMinor > 0) return { label: "Te deben", tone: "brand" };
  if (amountMinor < 0) return { label: "Debes", tone: "negative" };
  return { label: "Saldo del Plan", tone: "brand" };
}

/** The same on the brand's color, where the amount has no color of its own to say it. */
export function describeStanding(amountMinor: number): string {
  if (amountMinor === 0) return "Estás a mano";
  return amountMinor < 0 ? "Debes" : "Te deben";
}

/** The color of a Plan's card. The words of describeStanding always go with it. */
export function planTone(amountMinor: number): "owed" | "owes" | "even" {
  if (amountMinor === 0) return "even";
  return amountMinor < 0 ? "owes" : "owed";
}

/** The ticket's mood from the numbers (DESIGN.md → Brand). */
export function planMood(
  amountMinor: number,
  missingPayments: number,
  hasMovements = true,
): TicketMood {
  if (!hasMovements) return "calm";
  if (missingPayments === 0) return "settled";
  if (amountMinor < 0) return "owes";
  return missingPayments === 1 ? "almost" : "calm";
}

/** "Faltan 2 pagos", "Falta 1 pago" or "¡Ya quedaron!". A Plan just created has nothing to settle. */
export function describeMissing(missingPayments: number, hasMovements = true): string {
  if (!hasMovements) return "Sin gastos todavía";
  if (missingPayments === 0) return "¡Ya quedaron!";
  return missingPayments === 1 ? "Falta 1 pago" : `Faltan ${missingPayments} pagos`;
}

/** "2 de 6 ya quedaron", or "Todos están a mano" when nobody is missing. */
export function describeSettled(settled: number, total: number, hasMovements = true): string {
  if (!hasMovements) return total === 1 ? "1 persona" : `${total} personas`;
  if (settled >= total) return "Todos están a mano";
  return settled === 1 ? `1 de ${total} ya quedó` : `${settled} de ${total} ya quedaron`;
}

/**
 * What waits for an answer of this person: how many things, in the few words that fit in the card of a
 * Plan, and all of it for screen readers. Null when nothing does.
 */
export function describeWaiting(toConfirm: number, toLetIn: number) {
  const count = toConfirm + toLetIn;
  if (count === 0) return null;
  const payments = `${toConfirm} ${toConfirm === 1 ? "pago" : "pagos"} por confirmar`;
  const people = toLetIn === 1 ? "1 persona quiere unirse" : `${toLetIn} personas quieren unirse`;
  if (toLetIn === 0) return { count, short: `${toConfirm} por confirmar`, full: payments };
  if (toConfirm === 0) {
    return { count, short: `${count} ${count === 1 ? "quiere" : "quieren"} unirse`, full: people };
  }
  return { count, short: `${count} por contestar`, full: `${payments} y ${people}` };
}

/** Everything that a card or the screen of a Plan says about its accounts. */
export function planFacts(plan: Plan) {
  const { hasMovements } = plan;
  const amountMinor = plan.me.balanceMinor;
  const missingPayments = countMissingPayments(plan);
  const members = countedMembers(plan);
  return {
    amountMinor,
    missingPayments,
    hasMovements,
    mood: planMood(amountMinor, missingPayments, hasMovements),
    memberCount: members.length,
    /** Payments that wait for an answer of this person. */
    toConfirm: settlementsToAnswer(plan).length,
    /** People who ask to come in. Only its admins see them. */
    toLetIn: plan.isReadOnly ? 0 : plan.joinRequests.length,
    settledCount: members.filter(({ balanceMinor }) => balanceMinor === 0).length,
  };
}
