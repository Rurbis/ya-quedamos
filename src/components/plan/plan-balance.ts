import type { TicketMood } from "@/components/brand/ticket";
import type { AmountTone } from "@/components/ui/amount";

/** A balance in words. Positive: others owe you. Negative: you owe. Zero: everyone is even. */
export function describeBalance(amountMinor: number): { label: string; tone: AmountTone } {
  if (amountMinor > 0) return { label: "Te deben", tone: "brand" };
  if (amountMinor < 0) return { label: "Debes", tone: "negative" };
  return { label: "Saldo del Plan", tone: "brand" };
}

/** The ticket's mood from the numbers (DESIGN.md → Brand). */
export function planMood(amountMinor: number, missingPayments: number): TicketMood {
  if (missingPayments === 0) return "settled";
  if (amountMinor < 0) return "owes";
  return missingPayments === 1 ? "almost" : "calm";
}

/** "Faltan 2 pagos", "Falta 1 pago" or "¡Ya quedaron!". */
export function describeMissing(missingPayments: number): string {
  if (missingPayments === 0) return "¡Ya quedaron!";
  return missingPayments === 1 ? "Falta 1 pago" : `Faltan ${missingPayments} pagos`;
}

/** "2 de 6 ya quedaron", or "Todos están a mano" when nobody is missing. */
export function describeSettled(settled: number, total: number): string {
  if (settled >= total) return "Todos están a mano";
  return settled === 1 ? `1 de ${total} ya quedó` : `${settled} de ${total} ya quedaron`;
}
