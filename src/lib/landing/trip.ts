import type { TicketMood } from "@/components/brand/ticket";
import { allocate } from "@/lib/money/allocate";
import { settleUp } from "@/lib/money/settle-up";

/*
 * The trip that the landing page settles. The numbers come from the app's own math, and the pictures of
 * the page show the same trip (captures/people.ts).
 */

export const TRIP = {
  name: "Viaje a la playa",
  currency: "MXN",
  people: ["Ana", "Luis", "Sofía", "Diego"],
  expenses: [
    { description: "Casa en la playa", paidBy: "Ana", amountMinor: 600_000 },
    { description: "Súper", paidBy: "Luis", amountMinor: 180_000 },
    { description: "Gasolina", paidBy: "Sofía", amountMinor: 120_000 },
    { description: "Tacos al pastor", paidBy: "Diego", amountMinor: 100_000 },
  ],
} as const;

export const TRIP_TOTAL = TRIP.expenses.reduce((sum, { amountMinor }) => sum + amountMinor, 0);

const shares = allocate(
  TRIP_TOTAL,
  TRIP.people.map(() => 1),
);

/** What each person has to pay for, when it is the same for everybody. */
export const TRIP_SHARE = shares[0] ?? 0;

/** The payments that leave everybody even. */
export const TRIP_PAYMENTS = settleUp(
  TRIP.people.map((id, place) => ({
    id,
    balanceMinor:
      TRIP.expenses
        .filter(({ paidBy }) => paidBy === id)
        .reduce((sum, { amountMinor }) => sum + amountMinor, 0) - (shares[place] ?? 0),
  })),
);

const MOODS: readonly TicketMood[] = ["settled", "almost", "calm"];

/** How the ticket feels about the payments that are missing. */
export const moodFor = (missing: number): TicketMood => MOODS[missing] ?? "owes";
