import { allocate } from "@/lib/money/allocate";
import { cleanDisplayName } from "@/lib/profile/display-name";

/*
 * What was bought, when an expense is split by item. How many there are goes in the name, as people
 * write it: "3 × Cerveza".
 */

/** Mirror the rules of the table `expense_items`. */
export const MAX_ITEMS = 100;
export const MAX_ITEM_NAME_LENGTH = 60;

export type ExpenseItem = Readonly<{
  name: string;
  amountMinor: number;
  /** Who had it. Several people share it in equal parts. */
  memberIds: readonly string[];
}>;

/** One that is not saved yet. The id only tells it apart from the others on the screen. */
export type DraftItem = ExpenseItem & { readonly id: string };

export const newItem = (item: ExpenseItem): DraftItem => ({ id: crypto.randomUUID(), ...item });

/** The name as it is stored: clean, and never longer than what fits. */
export const cleanItemName = (text: string): string =>
  [...cleanDisplayName(text)].slice(0, MAX_ITEM_NAME_LENGTH).join("").trim();

export const nameWithUnits = (name: string, units: number): string =>
  cleanItemName(units > 1 ? `${units} × ${name}` : name);

const UNITS = /^(\d{1,2}) ?[×x] (?=\S)/i;

/** How many things an item is: 3 for "3 × Cerveza", and 1 when it does not say. */
export function unitsOf(name: string): number {
  return Math.max(1, Number(UNITS.exec(name)?.[1] ?? 1));
}

/** "3 × Cerveza" as three items, so that each person marks their own. The centavos are not lost. */
export function separateUnits({ name, amountMinor, memberIds }: DraftItem): DraftItem[] {
  const units = unitsOf(name);
  return allocate(amountMinor, Array<number>(units).fill(1)).map((part) =>
    newItem({ name: name.replace(UNITS, ""), amountMinor: part, memberIds }),
  );
}

export const sumItems = (items: readonly Pick<ExpenseItem, "amountMinor">[]): number =>
  items.reduce((total, { amountMinor }) => total + amountMinor, 0);
