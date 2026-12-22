import { CATEGORY_IDS, type CategoryId } from "@/lib/expenses/categories";
import type { Expense } from "@/lib/expenses/expenses";
import { allocate } from "@/lib/money/allocate";
import { currencyFractionDigits } from "@/lib/money/format-money";

/*
 * What the charts of a Plan say (SPEC-insights §3). Pure functions over the expenses that the screen
 * already read, so that the charts and the files cannot disagree. A day is a day on the calendar written
 * as text, "2026-12-21": the same one everywhere, so these count days in UTC and never use the clock.
 */

export const PERIODS = ["all", "week", "month", "lastMonth"] as const;
export type Period = (typeof PERIODS)[number];

export const PERIOD_NAMES: Readonly<Record<Period, string>> = {
  all: "Todo",
  week: "Últimos 7 días",
  month: "Este mes",
  lastMonth: "Mes pasado",
};

/** Both ends count. */
export type DayRange = Readonly<{ from: string; to: string }>;

const DAY_MS = 86_400_000;
const toNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
const fromNumber = (number: number) => new Date(number * DAY_MS).toISOString().slice(0, 10);

export const addDays = (day: string, days: number) => fromNumber(toNumber(day) + days);

const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

/** The first day of the month that is `months` away from the month of `day`. */
function addMonths(day: string, months: number): string {
  const [year = 0, month = 1] = day.split("-").map(Number);
  const index = year * 12 + month - 1 + months;
  const pad = (value: number, size: number) => String(value).padStart(size, "0");
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1, 2)}-01`;
}

const monthsBetween = (from: string, to: string) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 +
  Number(to.slice(5, 7)) -
  Number(from.slice(5, 7));

/** The days that a period covers on `today`. Null: every day. */
export function periodRange(period: Period, today: string): DayRange | null {
  switch (period) {
    case "all":
      return null;
    case "week":
      return { from: addDays(today, -6), to: today };
    case "month":
      return { from: monthStart(today), to: addDays(addMonths(today, 1), -1) };
    case "lastMonth":
      return { from: addMonths(today, -1), to: addDays(monthStart(today), -1) };
  }
}

/** What the charts need of an expense. */
export type Spending = Pick<Expense, "amountMinor" | "spentOn" | "category" | "payers" | "split">;

export type TimeUnit = "day" | "week" | "month";

/** One column of the chart over time: the days it covers, both ends included. */
export type Bucket = Readonly<{ from: string; to: string; amountMinor: number }>;

export type Summary = {
  totalMinor: number;
  count: number;
  /** What falls on the person who is looking. */
  mineMinor: number;
  /** The largest first. Percentages are whole and add up to 100. */
  categories: { category: CategoryId; amountMinor: number; percent: number }[];
  /** Everybody who paid or takes part, the one with the largest part first. */
  people: { memberId: string; partMinor: number; paidMinor: number; percent: number }[];
  /** Columns without gaps: a day with no expenses is a zero. */
  timeline: { unit: TimeUnit; buckets: Bucket[] };
};

type SummaryOptions = {
  /** Null: the whole Plan. */
  range: DayRange | null;
  today: string;
  meId: string;
  /** Who is in the Plan, in order of arrival: it breaks ties between people. */
  memberIds: readonly string[];
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Whole percentages that add up to 100, with the same rounding as money. Zeros when there is nothing. */
function percents(amounts: readonly number[]): number[] {
  return sum(amounts) > 0 ? allocate(100, amounts) : amounts.map(() => 0);
}

/** Days up to 31 go one by one, up to 26 weeks by week, and longer by month (SPEC-insights §3). */
export function timeUnitFor(days: number): TimeUnit {
  if (days <= 31) return "day";
  if (days <= 26 * 7) return "week";
  return "month";
}

/** The Monday on or before a day. */
function weekStart(day: string): string {
  const number = toNumber(day);
  const fromMonday = (new Date(number * DAY_MS).getUTCDay() + 6) % 7;
  return fromNumber(number - fromMonday);
}

function timeline(spending: readonly Spending[], start: string, end: string): Summary["timeline"] {
  const unit = timeUnitFor(toNumber(end) - toNumber(start) + 1);
  const buckets: { from: string; to: string; amountMinor: number }[] = [];
  let indexOf: (day: string) => number;
  if (unit === "month") {
    const first = monthStart(start);
    for (let month = first; month <= end; month = addMonths(month, 1)) {
      buckets.push({ from: month, to: addDays(addMonths(month, 1), -1), amountMinor: 0 });
    }
    indexOf = (day) => monthsBetween(first, day);
  } else {
    const size = unit === "week" ? 7 : 1;
    const first = unit === "week" ? weekStart(start) : start;
    for (let day = first; day <= end; day = addDays(day, size)) {
      buckets.push({ from: day, to: addDays(day, size - 1), amountMinor: 0 });
    }
    indexOf = (day) => Math.floor((toNumber(day) - toNumber(first)) / size);
  }
  for (const { spentOn, amountMinor } of spending) {
    const bucket = buckets[indexOf(spentOn)];
    if (bucket) bucket.amountMinor += amountMinor;
  }
  return { unit, buckets };
}

/** Everything the charts show, for the expenses of a period. */
export function summarize(
  expenses: readonly Spending[],
  { range, today, meId, memberIds }: SummaryOptions,
): Summary {
  const spending = expenses.filter(
    ({ spentOn }) => range === null || (spentOn >= range.from && spentOn <= range.to),
  );
  const totalMinor = sum(spending.map(({ amountMinor }) => amountMinor));

  const byCategory = new Map<CategoryId, number>();
  const byPerson = new Map<string, { partMinor: number; paidMinor: number }>();
  const personOf = (memberId: string) => {
    const person = byPerson.get(memberId) ?? { partMinor: 0, paidMinor: 0 };
    byPerson.set(memberId, person);
    return person;
  };
  for (const { category, amountMinor, payers, split } of spending) {
    byCategory.set(category, (byCategory.get(category) ?? 0) + amountMinor);
    for (const payer of payers) personOf(payer.memberId).paidMinor += payer.amountMinor;
    for (const part of split) personOf(part.memberId).partMinor += part.amountMinor;
  }

  const categories = CATEGORY_IDS.flatMap((category) => {
    const amountMinor = byCategory.get(category);
    return amountMinor === undefined ? [] : [{ category, amountMinor }];
  }).sort((a, b) => b.amountMinor - a.amountMinor); // Stable: ties keep the order of CATEGORY_IDS.
  const categoryPercents = percents(categories.map(({ amountMinor }) => amountMinor));

  const arrival = (memberId: string) => {
    const index = memberIds.indexOf(memberId);
    return index === -1 ? memberIds.length : index;
  };
  const people = [...byPerson]
    .map(([memberId, totals]) => ({ memberId, ...totals }))
    .sort(
      (a, b) =>
        b.partMinor - a.partMinor ||
        b.paidMinor - a.paidMinor ||
        arrival(a.memberId) - arrival(b.memberId) ||
        a.memberId.localeCompare(b.memberId),
    );
  const peoplePercents = percents(people.map(({ partMinor }) => partMinor));

  const days = spending.map(({ spentOn }) => spentOn).sort();
  const [first] = days;
  const last = days.at(-1);
  let chart: Summary["timeline"] = { unit: "day", buckets: [] };
  if (first !== undefined && last !== undefined) {
    // A period shows all its days up to today, so an empty end of the month reads as such.
    const start = range?.from ?? first;
    const sofar = range === null ? last : [range.to, today].sort()[0];
    chart = timeline(spending, start, [last, sofar ?? last].sort().at(-1) ?? last);
  }

  return {
    totalMinor,
    count: spending.length,
    mineMinor: sum(
      spending.flatMap(({ split }) =>
        split.filter(({ memberId }) => memberId === meId).map(({ amountMinor }) => amountMinor),
      ),
    ),
    categories: categories.map((entry, index) => ({
      ...entry,
      percent: categoryPercents[index] ?? 0,
    })),
    people: people.map((entry, index) => ({ ...entry, percent: peoplePercents[index] ?? 0 })),
    timeline: chart,
  };
}

// ── Words and marks for the charts ──────────────────────────────────────────────────────────────

/**
 * Round marks for an axis of amounts, from zero up to a top that holds the largest value, in minor
 * units. Steps of 1, 2, 2.5 or 5 times a power of ten, so that they read well in any currency.
 */
export function amountTicks(maxMinor: number, marks = 4): number[] {
  if (maxMinor <= 0) return [0];
  const rough = maxMinor / marks;
  const power = 10 ** Math.floor(Math.log10(rough));
  // Below 10 minor units, 2.5 would be a fraction of a centavo.
  const factors = power >= 10 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  const step = Math.max(1, Math.round((factors.find((f) => f * power >= rough) ?? 10) * power));
  const top = Math.ceil(maxMinor / step) * step;
  return Array.from({ length: top / step + 1 }, (_, index) => index * step);
}

const tickFormats = new Map<string, Intl.NumberFormat>();

/** "$0", "$2,500", "$1.5 mil" or "USD 20 k": an axis has no room for cents. */
export function formatTick(amountMinor: number, currency: string): string {
  const major = amountMinor / 10 ** currencyFractionDigits(currency);
  const compact = major >= 10_000;
  const key = `${currency}:${compact}`;
  let format = tickFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency,
      maximumFractionDigits: compact ? 1 : 2,
      minimumFractionDigits: 0,
      ...(compact && { notation: "compact" }),
    });
    tickFormats.set(key, format);
  }
  return format.format(major);
}

const utc = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("es-MX", { ...options, timeZone: "UTC" });
const SHORT_DAY = utc({ day: "numeric", month: "short" });
const LONG_DAY = utc({ day: "numeric", month: "long" });
const LONG_DAY_YEAR = utc({ day: "numeric", month: "long", year: "numeric" });
const SHORT_MONTH = utc({ month: "short" });
const SHORT_MONTH_YEAR = utc({ month: "short", year: "numeric" });
const LONG_MONTH_YEAR = utc({ month: "long", year: "numeric" });
const DAY_NUMBER = utc({ day: "numeric" });

const asDate = (day: string) => new Date(toNumber(day) * DAY_MS);
const capitalize = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/**
 * The name of a column. Short, under the axis: "21 dic", "15 dic" (a week, by its Monday) or "dic"
 * ("ene 2027" when the year has to be said). Long, to read it: "21 de diciembre", "Del 15 al 21 de
 * diciembre" or "Diciembre de 2026".
 */
export function nameBucket(
  { from, to }: Pick<Bucket, "from" | "to">,
  unit: TimeUnit,
  length: "short" | "long",
  withYear = false,
): string {
  if (unit === "month") {
    if (length === "long") return capitalize(LONG_MONTH_YEAR.format(asDate(from)));
    return (withYear ? SHORT_MONTH_YEAR : SHORT_MONTH).format(asDate(from));
  }
  if (length === "short") return SHORT_DAY.format(asDate(from));
  const long = withYear ? LONG_DAY_YEAR : LONG_DAY;
  if (unit === "day") return long.format(asDate(from));
  const end = long.format(asDate(to));
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `Del ${sameMonth ? DAY_NUMBER.format(asDate(from)) : LONG_DAY.format(asDate(from))} al ${end}`;
}
