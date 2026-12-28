import { formatMoney } from "@/lib/money/format-money";
import { currentMembers, type Plan } from "@/lib/plans/plans";
import type { DraftReading, ExpenseDraft, Problem } from "./draft";
import type { Expense, Payer, SplitMethod, Stake } from "./expenses";

/** The people of the Plan, from the point of view of whoever is looking. */
export type Crowd = Readonly<{
  me: string;
  /** Everybody who is or was in the Plan. */
  people: readonly { id: string; name: string }[];
  /** Who is in it now: together they are "todos". */
  current: readonly string[];
}>;

export const crowdOf = (plan: Pick<Plan, "me" | "members">): Crowd => ({
  me: plan.me.id,
  people: plan.members,
  current: currentMembers(plan).map(({ id }) => id),
});

export const SPLIT_NAMES: Readonly<Record<SplitMethod, string>> = {
  equal: "Partes iguales",
  exact: "Montos exactos",
  percent: "Porcentajes",
  shares: "Porciones",
  items: "Por artículo",
};

/** "Tú" or their name. Who is no longer in the list still took part. */
export const nameOf = ({ me, people }: Crowd, memberId: string): string =>
  memberId === me ? "Tú" : (people.find(({ id }) => id === memberId)?.name ?? "Alguien");

/** "Tú", "Ana y tú", "Ana, Luis y tú" or "4 personas". You always go last, as it is said in Spanish. */
export function listNames(crowd: Crowd, memberIds: readonly string[]): string {
  if (memberIds.length > 3) return `${memberIds.length} personas`;
  const others = memberIds.filter((id) => id !== crowd.me).map((id) => nameOf(crowd, id));
  const names = others.length < memberIds.length ? [...others, "tú"] : others;
  const last = names.pop() ?? "Nadie";
  if (names.length === 0) return last === "tú" ? "Tú" : last;
  // "e" before the sound of "i": "Ana e Inés", but "Ana y Hielo".
  const and = /^h?[ií](?![aeou])/i.test(last) ? "e" : "y";
  return `${names.join(", ")} ${and} ${last}`;
}

/** "Pagaste tú", "Pagó Ana" or "Pagaron Ana y tú". */
export function describePayers(crowd: Crowd, payers: readonly Pick<Payer, "memberId">[]): string {
  const ids = payers.map(({ memberId }) => memberId);
  const [only] = ids;
  if (ids.length === 1 && only !== undefined) {
    return only === crowd.me ? "Pagaste tú" : `Pagó ${nameOf(crowd, only)}`;
  }
  const names = listNames(crowd, ids);
  return `Pagaron ${names}`;
}

/** Who shares something: "Todos", "Ana y tú" or "4 personas". */
export function nameGroup(crowd: Crowd, memberIds: readonly string[]): string {
  const isEverybody =
    memberIds.length > 1 &&
    memberIds.length === crowd.current.length &&
    crowd.current.every((id) => memberIds.includes(id));
  return isEverybody ? "Todos" : listNames(crowd, memberIds);
}

/** "Todos, en partes iguales", "Ana y tú, en partes iguales" or "4 personas, por porciones". */
export function describeSplit(
  crowd: Crowd,
  method: SplitMethod,
  split: readonly { memberId: string }[],
): string {
  const ids = split.map(({ memberId }) => memberId);
  if (ids.length === 0) return "Falta elegir entre quiénes";
  const [only] = ids;
  if (ids.length === 1 && only !== undefined) {
    return only === crowd.me ? "Solo tú" : `Solo ${nameOf(crowd, only)}`;
  }
  const how: Record<SplitMethod, string> = {
    equal: "en partes iguales",
    exact: "con montos exactos",
    percent: "por porcentaje",
    shares: "por porciones",
    items: "por artículo",
  };
  return `${nameGroup(crowd, ids)}, ${how[method]}`;
}

/** What somebody reads under the amount while typing: who paid, and what it costs them. */
export function describeDraft(
  crowd: Crowd,
  { method }: Pick<ExpenseDraft, "method">,
  { payers, split, parts, amountMinor, problems }: DraftReading,
  payerId: string,
  currency: string,
): string {
  const paid = describePayers(crowd, payers.length > 0 ? payers : [{ memberId: payerId }]);
  if (amountMinor === null || problems.split || parts.size === 0) {
    return split.length > 1 ? `${paid}, entre ${split.length}` : paid;
  }
  if (method === "equal" && split.length > 1) {
    const even = amountMinor % split.length === 0;
    const each = formatMoney(Math.floor(amountMinor / split.length), currency);
    return `${paid}, cada quien pone ${even ? "" : "cerca de "}${each}`;
  }
  const mine = parts.get(crowd.me);
  return mine === undefined
    ? `${paid}, tú no participas`
    : `${paid}, a ti te tocan ${formatMoney(mine, currency)}`;
}

/** What is missing for a list to add up, and how to fix it. */
export function describeProblem(
  crowd: Crowd,
  problem: Problem,
  format: (value: number) => string,
): string {
  if (problem.kind === "nobody") return "Elige al menos a una persona";
  if (problem.kind === "no_items") return "Agrega al menos un artículo";
  if (problem.kind === "unassigned") {
    return problem.count === 1
      ? "Falta decir quién pidió 1 artículo"
      : `Falta decir quién pidió ${problem.count} artículos`;
  }
  if (problem.kind === "unreadable") {
    const [first = ""] = problem.memberIds;
    const name = nameOf(crowd, first);
    return first === crowd.me
      ? "Revisa lo que escribiste para ti"
      : `Revisa lo que escribiste para ${name}`;
  }
  const amount = format(Math.abs(problem.gap));
  return problem.gap > 0 ? `Falta asignar ${amount}` : `Sobran ${amount}`;
}

/** 3333 → "33.33 %", with a no-break space as Spanish writes it. */
export const formatPercent = (hundredths: number) => `${hundredths / 100}\u00a0%`;

type StakeText = {
  label: string;
  tone: "positive" | "negative" | "muted";
  /** The amount to show with it. Nothing when it did not change your balance. */
  amountMinor?: number;
  /** All of it, when payments cover only a part: "debes $50, de $150". */
  ofMinor?: number;
  /** Payments cover all of it. */
  isPaid?: boolean;
};

/** The right side of an expense in the list: what it did to your balance, and what is missing of it. */
export function describeStake(
  { netMinor, takesPart }: Pick<Stake, "netMinor" | "takesPart">,
  /** How much of it the payments already cover (settlements/covered-parts.ts). */
  coveredMinor = 0,
): StakeText {
  if (!takesPart) return { label: "no participas", tone: "muted" };
  if (netMinor === 0) return { label: "a mano", tone: "muted" };

  const lent = netMinor > 0;
  const wholeMinor = Math.abs(netMinor);
  const amountMinor = Math.max(wholeMinor - coveredMinor, 0);
  if (amountMinor === 0) {
    const label = lent ? "te pagaron" : "pagaste";
    return { label, tone: "muted", amountMinor: wholeMinor, isPaid: true };
  }
  const tone = lent ? "positive" : "negative";
  if (amountMinor === wholeMinor) {
    return { label: lent ? "prestaste" : "debes", tone, amountMinor };
  }
  return { label: lent ? "te deben" : "debes", tone, amountMinor, ofMinor: wholeMinor };
}

/** The same in the detail of the expense, once there are payments. Null while there are none. */
export function describeCovered(
  stake: Pick<Stake, "netMinor" | "takesPart">,
  coveredMinor: number,
  currency: string,
): string | null {
  const { isPaid, amountMinor = 0, ofMinor } = describeStake(stake, coveredMinor);
  const lent = stake.netMinor > 0;
  if (isPaid) return lent ? "Ya te pagaron lo que prestaste." : "Ya pagaste tu parte.";
  if (ofMinor === undefined) return null;
  const left = `${formatMoney(amountMinor, currency)} de ${formatMoney(ofMinor, currency)}`;
  return `${lent ? "Te deben" : "Debes"} ${left}. Los pagos cubren primero los gastos más viejos.`;
}

/** Whether somebody can change or delete an expense. The database checks it again. */
export const canChange = (
  { me, isReadOnly }: { me: { id: string; role: "admin" | "member" }; isReadOnly: boolean },
  { authorId, deletedAt }: Pick<Expense, "authorId" | "deletedAt">,
): boolean => !isReadOnly && deletedAt === null && (authorId === me.id || me.role === "admin");
