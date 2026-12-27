import { allocate } from "@/lib/money/allocate";
import { decimalText } from "@/lib/money/format-money";
import { parseMoney } from "@/lib/money/parse-money";
import { splitByItem } from "@/lib/money/split-items";
import { cleanDisplayName } from "@/lib/profile/display-name";
import { CATEGORY_NAMES, guessCategory, type CategoryId } from "./categories";
import {
  FIRST_DAY,
  MAX_AMOUNT_MINOR,
  type Expense,
  type ExpenseDetails,
  type Payer,
  type SplitMethod,
} from "./expenses";
import type { Extras } from "./extras";
import { newItem, type DraftItem } from "./items";

/*
 * The form of an expense before it is saved: what the person typed, as they typed it, and pure functions
 * that read it. Nothing here draws, and nothing here decides: the database works the split out again.
 */

/** What was typed next to each person, by the id of the member. */
export type Entries = Readonly<Record<string, string>>;

/** A photo that is only on this device: it is uploaded when the expense is saved. */
export type NewTicket = Readonly<{
  id: string;
  photo: Blob;
  /** Tells this photo from others (receipts/photo-mark.ts). Some browsers cannot take it. */
  mark?: string;
}>;

export type ExpenseDraft = Readonly<{
  amount: string;
  description: string;
  /** Null until the person picks one: meanwhile the description suggests it. */
  category: CategoryId | null;
  spentOn: string;
  notes: string;
  /** False: payerId paid it all. True: each one paid what `paid` says. */
  severalPayers: boolean;
  payerId: string;
  paid: Entries;
  method: SplitMethod;
  /** Each way to split keeps its own values, so that trying another one loses nothing. */
  included: readonly string[];
  exact: Entries;
  percent: Entries;
  shares: Readonly<Record<string, number>>;
  items: readonly DraftItem[];
  /** What the bill has besides the items: a discount, the tip… */
  extras: Extras;
  /** The photo of the ticket: one just taken, or the path of the one it already had. */
  ticket: NewTicket | string | null;
}>;

/** You paid, for everybody, today: the expense that only needs an amount. */
export function newDraft(me: string, people: readonly string[], today: string): ExpenseDraft {
  return {
    amount: "",
    description: "",
    category: null,
    spentOn: today,
    notes: "",
    severalPayers: false,
    payerId: me,
    paid: {},
    method: "equal",
    included: people,
    exact: {},
    percent: {},
    shares: Object.fromEntries(people.map((id) => [id, 1])),
    items: [],
    extras: {},
    ticket: null,
  };
}

/**
 * People who came into the Plan after the form was prepared, which can be long before it is used. They
 * take part like everybody else, unless it was already chosen who does.
 */
export function withNewcomers(
  draft: ExpenseDraft,
  known: readonly string[],
  newcomers: readonly string[],
): ExpenseDraft {
  const { included, shares } = draft;
  const everybody = known.every((id) => included.includes(id));
  const share = known.every((id) => (shares[id] ?? 0) > 0) ? 1 : 0;
  return {
    ...draft,
    included: everybody ? [...included, ...newcomers] : included,
    shares: { ...shares, ...Object.fromEntries(newcomers.map((id) => [id, share])) },
  };
}

/** The form can wait open since yesterday: with nothing typed, the expense is for the day it is now. */
export function withToday(draft: ExpenseDraft, before: string, today: string): ExpenseDraft {
  const untouched = !draft.amount && !draft.description && !draft.notes;
  return untouched && draft.spentOn === before ? { ...draft, spentOn: today } : draft;
}

/** Hundredths of a percent, as text: 3333 is "33.33". */
const percentText = (hundredths: number) => String(hundredths / 100);

/** An expense that was already saved, ready to be changed. */
export function draftOf(expense: Expense, currency: string): ExpenseDraft {
  const { payers, split, method } = expense;
  const ids = split.map(({ memberId }) => memberId);
  const entries = (text: (share: Expense["split"][number]) => string) =>
    Object.fromEntries(split.map((share) => [share.memberId, text(share)]));
  return {
    amount: decimalText(expense.amountMinor, currency),
    description: expense.description,
    category: expense.category,
    spentOn: expense.spentOn,
    notes: expense.notes ?? "",
    severalPayers: payers.length > 1,
    payerId: payers[0]?.memberId ?? "",
    paid: Object.fromEntries(
      payers.map(({ memberId, amountMinor }) => [memberId, decimalText(amountMinor, currency)]),
    ),
    method,
    included: ids,
    exact: method === "exact" ? entries((s) => decimalText(s.amountMinor, currency)) : {},
    percent: method === "percent" ? entries((s) => percentText(s.weight ?? 0)) : {},
    shares: Object.fromEntries(
      split.map(({ memberId, weight }) => [memberId, method === "shares" ? (weight ?? 1) : 1]),
    ),
    items: expense.items.map(newItem),
    extras: expense.extras,
    ticket: expense.receiptPath,
  };
}

export const categoryOf = ({ category, description }: ExpenseDraft): CategoryId | null =>
  category ?? guessCategory(description);

/** "33.33", "33,3" or "33 %" in hundredths of a percent. Null when it is not a percentage up to 100. */
export function parsePercent(text: string): number | null {
  const match = /^(\d{1,3})?(?:[.,](\d{0,2}))?%?$/.exec(text.replace(/\s/g, ""));
  const [, whole = "", fraction = ""] = match ?? [];
  if (whole === "" && fraction === "") return null;
  const hundredths = Number(`${whole}${fraction.padEnd(2, "0")}`);
  return hundredths <= 10_000 ? hundredths : null;
}

/**
 * What keeps a list of people and values from adding up. `gap` is what is left to assign, or what there
 * is too much of when it is negative: minor units, or hundredths of a percent.
 */
export type Problem =
  | { kind: "nobody" }
  | { kind: "unreadable"; memberIds: readonly string[] }
  | { kind: "gap"; gap: number }
  | { kind: "no_items" }
  /** How many items still belong to nobody. */
  | { kind: "unassigned"; count: number };

export type DraftReading = {
  /** Null when there is no amount yet, or it cannot be read. */
  amountMinor: number | null;
  payers: Payer[];
  split: { memberId: string; value: number }[];
  /** What each person would have to pay. Empty without an amount. */
  parts: ReadonlyMap<string, number>;
  problems: {
    amount: "missing" | "unreadable" | "too_large" | null;
    payers: Problem | null;
    split: Problem | null;
    day: boolean;
  };
  /** What to save, except for the photo. Null while something does not add up. */
  details: Omit<ExpenseDetails, "receiptPath"> | null;
};

type Value = { memberId: string; value: number };

/** Stands for whoever will take what is still unassigned. */
const NOBODY = "";

/** Reads one text per person. A zero is the same as leaving it empty: that person does not take part. */
function readEntries(
  entries: Entries,
  people: readonly string[],
  read: (text: string) => number | null,
): { values: Value[]; unreadable: string[] } {
  const values: Value[] = [];
  const unreadable: string[] = [];
  for (const memberId of people) {
    const text = entries[memberId]?.trim() ?? "";
    if (text === "") continue;
    const value = read(text);
    if (value === null) unreadable.push(memberId);
    else if (value > 0) values.push({ memberId, value });
  }
  return { values, unreadable };
}

const sum = (values: readonly Value[]) => values.reduce((total, { value }) => total + value, 0);

/** `total` is what the values have to add up to. Null: there is nothing to add up to. */
function findProblem(
  { values, unreadable }: { values: readonly Value[]; unreadable: readonly string[] },
  total: number | null,
): Problem | null {
  if (unreadable.length > 0) return { kind: "unreadable", memberIds: unreadable };
  if (total === null) return values.length === 0 ? { kind: "nobody" } : null;
  const gap = total - sum(values);
  return gap === 0 ? null : { kind: "gap", gap };
}

function readAmount(text: string, currency: string) {
  if (text.trim() === "") return { amountMinor: null, problem: "missing" } as const;
  const amountMinor = parseMoney(text, currency);
  if (amountMinor === null) return { amountMinor: null, problem: "unreadable" } as const;
  if (amountMinor === 0) return { amountMinor: null, problem: "missing" } as const;
  if (amountMinor > MAX_AMOUNT_MINOR) return { amountMinor: null, problem: "too_large" } as const;
  return { amountMinor, problem: null };
}

function readSplit(draft: ExpenseDraft, people: readonly string[], currency: string) {
  const { method, included, shares } = draft;
  const weigh = (weights: (id: string) => number) => ({
    values: people
      .map((memberId) => ({ memberId, value: weights(memberId) }))
      .filter(({ value }) => value > 0),
    unreadable: [],
  });
  if (method === "items") {
    const had = (id: string) => draft.items.some(({ memberIds }) => memberIds.includes(id));
    return weigh((id) => (had(id) ? 1 : 0));
  }
  if (method === "equal") return weigh((id) => (included.includes(id) ? 1 : 0));
  if (method === "shares") return weigh((id) => shares[id] ?? 0);
  if (method === "percent") return readEntries(draft.percent, people, parsePercent);
  return readEntries(draft.exact, people, (text) => parseMoney(text, currency));
}

function findItemsProblem(items: readonly DraftItem[]): Problem | null {
  if (items.length === 0) return { kind: "no_items" };
  const count = items.filter(({ memberIds }) => memberIds.length === 0).length;
  return count === 0 ? null : { kind: "unassigned", count };
}

/**
 * The same parts that the database will work out. While percentages do not reach 100, the ones so far.
 * By item, each person's share of what is already theirs: the rest belongs to nobody yet.
 */
function drawParts(
  amountMinor: number | null,
  { method, items }: ExpenseDraft,
  values: readonly Value[],
  people: readonly string[],
): ReadonlyMap<string, number> {
  const total = sum(values);
  if (amountMinor === null || values.length === 0 || (method === "percent" && total > 10_000)) {
    return new Map();
  }
  if (method === "items") {
    const left = items.map((item) =>
      item.memberIds.length > 0 ? item : { ...item, memberIds: [NOBODY] },
    );
    const parts = new Map(splitByItem(amountMinor, left, [...people, NOBODY]));
    parts.delete(NOBODY);
    return parts;
  }
  if (method === "exact") return new Map(values.map(({ memberId, value }) => [memberId, value]));
  const weights = values.map(({ value }) => value);
  const parts = allocate(
    amountMinor,
    method === "percent" ? [...weights, 10_000 - total] : weights,
  );
  return new Map(values.map(({ memberId }, index) => [memberId, parts[index] ?? 0]));
}

/** Lines may be empty, but none has spaces at its ends or invisible characters. Null: no note. */
export function cleanNote(text: string): string | null {
  const note = text
    .split(/\r\n?|\n/)
    .map(cleanDisplayName)
    .join("\n")
    .trim();
  return note === "" ? null : note;
}

/**
 * Reads the whole form. `people` are the members who can take part, in order of arrival: the extra
 * centavos go to the first ones, here and in the database.
 */
export function readDraft(
  draft: ExpenseDraft,
  people: readonly string[],
  currency: string,
  lastDay: string,
  /** The first day it may be: a recurring expense is due after today. */
  firstDay: string = FIRST_DAY,
): DraftReading {
  const { amountMinor, problem: amountProblem } = readAmount(draft.amount, currency);

  const paid = readEntries(draft.paid, people, (text) => parseMoney(text, currency));
  const payers = draft.severalPayers
    ? paid.values.map(({ memberId, value }) => ({ memberId, amountMinor: value }))
    : amountMinor === null
      ? []
      : [{ memberId: draft.payerId, amountMinor }];

  const shared = readSplit(draft, people, currency);
  const weighted = draft.method === "equal" || draft.method === "shares";
  const total = weighted ? null : draft.method === "percent" ? 10_000 : amountMinor;

  const day = draft.spentOn;
  const problems = {
    amount: amountProblem,
    payers: draft.severalPayers ? findProblem(paid, amountMinor) : null,
    split: draft.method === "items" ? findItemsProblem(draft.items) : findProblem(shared, total),
    day: !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < firstDay || day > lastDay,
  };

  const isReady = !problems.payers && !problems.split && !problems.day;
  const category = categoryOf(draft) ?? "other";
  return {
    amountMinor,
    payers,
    split: shared.values,
    parts: drawParts(amountMinor, draft, shared.values, people),
    problems,
    details:
      amountMinor !== null && isReady
        ? {
            description: cleanDisplayName(draft.description) || CATEGORY_NAMES[category],
            amountMinor,
            spentOn: day,
            category,
            notes: cleanNote(draft.notes),
            method: draft.method,
            payers,
            split: draft.method === "items" ? [] : shared.values,
            items:
              draft.method === "items"
                ? draft.items.map(({ name, amountMinor: price, memberIds }) => ({
                    name,
                    amountMinor: price,
                    memberIds,
                  }))
                : [],
            extras: draft.method === "items" ? draft.extras : {},
          }
        : null,
  };
}
