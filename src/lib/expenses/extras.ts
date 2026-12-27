import { parseMoney } from "@/lib/money/parse-money";

/*
 * What a bill has besides the items, when an expense is split by item: at most one amount of each kind,
 * in minor units and always positive. Nobody has them: each person's part of the total follows what they
 * had (money/split-items.ts).
 */

/** Mirrors the kinds of the table `expense_items`, in the order they are shown. */
export const EXTRA_KINDS = ["discount", "tip", "tax", "other"] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];

export const EXTRA_NAMES: Readonly<Record<ExtraKind, string>> = {
  discount: "Descuento",
  tip: "Propina",
  tax: "Impuestos",
  other: "Otros cargos",
};

export type Extras = Readonly<Partial<Record<ExtraKind, number>>>;

const isExtraKind = (kind: string): kind is ExtraKind =>
  EXTRA_KINDS.some((known) => known === kind);

/** Only those that are something. */
export const makeExtras = (amounts: Extras): Extras =>
  Object.fromEntries(Object.entries(amounts).filter(([, amountMinor]) => amountMinor > 0));

/** What each one does to the total: the discount is taken off. */
const effects = (extras: Extras) =>
  EXTRA_KINDS.flatMap((kind) => {
    const amountMinor = extras[kind];
    if (!amountMinor) return [];
    return [{ kind, amountMinor: kind === "discount" ? -amountMinor : amountMinor }];
  });

/** What they add to the items, or take off when it is negative. */
export const sumExtras = (extras: Extras): number =>
  effects(extras).reduce((total, { amountMinor }) => total + amountMinor, 0);

export type BillLine = Readonly<{ label: string; amountMinor: number }>;

/**
 * The lines between the items and the total, with a minus for what is taken off. What nobody wrote down
 * is the last one: the difference with the total. Without a total there is none.
 */
export function listExtras(
  extras: Extras,
  itemsMinor: number,
  totalMinor: number | null,
): BillLine[] {
  const lines = effects(extras).map(({ kind, amountMinor }) => ({
    label: EXTRA_NAMES[kind],
    amountMinor,
  }));
  const rest = totalMinor === null ? 0 : totalMinor - itemsMinor - sumExtras(extras);
  if (rest === 0) return lines;
  const guess = rest > 0 ? "Propina, impuestos y otros" : EXTRA_NAMES.discount;
  return [
    ...lines,
    { label: lines.length > 0 ? "Diferencia con el total" : guess, amountMinor: rest },
  ];
}

/** The same, with the difference already in one of them: what there is to correct, not to work out. */
export function explainRest(extras: Extras, itemsMinor: number, totalMinor: number | null): Extras {
  const rest = totalMinor === null ? 0 : totalMinor - itemsMinor - sumExtras(extras);
  const kind = rest < 0 ? "discount" : "other";
  return makeExtras({ ...extras, [kind]: (extras[kind] ?? 0) + Math.abs(rest) });
}

/** What was typed for each one. */
export type ExtraEntries = Readonly<Record<ExtraKind, string>>;
export type ExtraProblem = "unreadable" | "too_large";

/**
 * Reads what was typed. The bill has to stay between a centavo and `maxMinor`: a discount cannot take all
 * of it off, and the largest charge is the one to blame when it is too much.
 */
export function readExtras(
  entries: ExtraEntries,
  itemsMinor: number,
  currency: string,
  maxMinor: number,
) {
  const amounts: Partial<Record<ExtraKind, number>> = {};
  const problems: Partial<Record<ExtraKind, ExtraProblem>> = {};
  for (const kind of EXTRA_KINDS) {
    const text = entries[kind].trim();
    const amountMinor = text === "" ? 0 : parseMoney(text, currency);
    if (amountMinor === null) problems[kind] = "unreadable";
    else if (amountMinor > maxMinor) problems[kind] = "too_large";
    else amounts[kind] = amountMinor;
  }
  const extras = makeExtras(amounts);
  const totalMinor = itemsMinor + sumExtras(extras);
  if (totalMinor <= 0) problems.discount ??= "too_large";
  if (totalMinor > maxMinor) {
    const [largest] = EXTRA_KINDS.filter((kind) => kind !== "discount").toSorted(
      (a, b) => (extras[b] ?? 0) - (extras[a] ?? 0),
    );
    if (largest) problems[largest] ??= "too_large";
  }
  return { extras, totalMinor, problems };
}

/** A line of the bill as the database has it. One without a kind is from before there were any. */
type Line = Readonly<{
  kind?: string | undefined;
  name: string;
  amount_minor: number;
  member_ids: readonly string[];
}>;

/** What somebody had, on one side, and the rest of the bill on the other. */
export function readLines(lines: readonly Line[]) {
  const amounts: Partial<Record<ExtraKind, number>> = {};
  for (const { kind = "item", amount_minor } of lines) {
    if (isExtraKind(kind)) amounts[kind] = amount_minor;
  }
  return {
    items: lines
      .filter(({ kind = "item" }) => !isExtraKind(kind))
      .map(({ name, amount_minor, member_ids }) => ({
        name,
        amountMinor: amount_minor,
        memberIds: member_ids,
      })),
    extras: amounts satisfies Extras,
  };
}

/** The other way around: the extras go after the items, and belong to nobody. */
export const extraLines = (extras: Extras) =>
  EXTRA_KINDS.flatMap((kind) => {
    const amount_minor = extras[kind];
    return amount_minor ? [{ kind, name: EXTRA_NAMES[kind], amount_minor, member_ids: [] }] : [];
  });
