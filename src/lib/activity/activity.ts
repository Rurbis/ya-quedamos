import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { nameDay } from "@/lib/dates/format-date";
import { CATEGORY_IDS, CATEGORY_NAMES } from "@/lib/expenses/categories";
import { listNames, nameOf, SPLIT_NAMES, type Crowd } from "@/lib/expenses/describe-expense";
import { countPeople } from "@/lib/invitations/describe-invite";
import { SPLIT_METHODS } from "@/lib/expenses/expenses";
import { EXTRA_KINDS, EXTRA_NAMES } from "@/lib/expenses/extras";
import { formatMoney } from "@/lib/money/format-money";
import { currencyName } from "@/lib/plans/currencies";
import { FREQUENCIES, FREQUENCY_NAMES } from "@/lib/recurring/schedule";
import { describePayment } from "@/lib/settlements/describe-settlement";
import { answer } from "@/lib/supabase/answer";
import type { Database } from "@/lib/supabase/database.types";

/*
 * The history of a Plan. The database writes each line together with the change it tells (nobody can edit
 * or delete one), and these functions put it into words.
 */

type Client = SupabaseClient<Database>;

export type ActivityEntry = {
  id: number;
  /** Null: the app itself. */
  actorId: string | null;
  action: string;
  entityId: string;
  changes: unknown;
  createdAt: string;
};

export type ActivityList = { entries: ActivityEntry[]; hasMore: boolean };

export async function loadActivity(
  client: Client,
  planId: string,
  limit: number,
): Promise<ActivityList> {
  const rows = await answer(
    client
      .from("activity_log")
      .select("id, actor_member_id, action, entity_id, changes, created_at")
      .eq("plan_id", planId)
      .order("id", { ascending: false })
      .limit(limit + 1),
  );
  const entries = rows.map((row) => ({
    id: row.id,
    actorId: row.actor_member_id,
    action: row.action,
    entityId: row.entity_id,
    changes: row.changes,
    createdAt: row.created_at,
  }));
  return { entries: entries.slice(0, limit), hasMore: entries.length > limit };
}

/** What the entry is about, to pick its icon. */
export type ActivityTopic =
  "plan" | "member" | "invite" | "added" | "edited" | "deleted" | "back" | "payment" | "repeats";

export type ActivityText = { topic: ActivityTopic; title: string; details: string[] };

const pair = <T extends z.core.$ZodType>(value: T) => z.tuple([value, value]);
const text = z.string();

const inviteFacts = z.object({
  days: z.int(),
  name: z.optional(text),
  max_people: z.optional(z.int()),
});

const nameLink = (name: string | undefined) =>
  name ? `el link «${name}»` : "un link de invitación";

const planChanges = z.object({
  name: z.optional(pair(text)),
  emoji: z.optional(pair(text)),
  currency: z.optional(pair(text)),
});

const people = z.array(z.object({ member_id: text }));
const expenseChanges = z.object({
  title: text,
  description: z.optional(pair(text)),
  amount_minor: z.optional(pair(z.int())),
  spent_on: z.optional(pair(text)),
  category: z.optional(pair(z.enum(CATEGORY_IDS))),
  notes: z.optional(pair(z.nullable(text))),
  split_method: z.optional(pair(z.enum(SPLIT_METHODS))),
  payers: z.optional(pair(people)),
  split: z.optional(pair(people)),
  receipt_path: z.optional(pair(z.nullable(text))),
  items: z.optional(pair(z.nullable(z.object({ count: z.int() })))),
  extras: z.optional(pair(z.nullable(z.record(text, z.int())))),
});

const expenseFacts = z.object({ description: text, amount_minor: z.int() });
const settlementFacts = z.object({ from: text, to: text, amount_minor: z.int() });
const recurringFacts = z.object({
  description: text,
  amount_minor: z.optional(z.int()),
  frequency: z.optional(z.enum(FREQUENCIES)),
  reason: z.optional(text),
});

/** Why the daily task paused one on its own (pause_reason). */
const STOPPED_BECAUSE: Readonly<Record<string, string>> = {
  member_gone: "Alguien que paga o participa ya no está en el Plan",
  plan_archived: "El Plan está archivado",
};

const fromTo = (label: string, [before, after]: readonly [string, string]) =>
  `${label}: ${before} → ${after}`;

function describeExpenseChanges(changes: unknown, crowd: Crowd, currency: string): ActivityText {
  const read = expenseChanges.parse(changes);
  const details: string[] = [];
  const add = <T>(
    label: string,
    values: readonly [T, T] | undefined,
    show: (value: T) => string,
  ) => {
    if (values) details.push(fromTo(label, [show(values[0]), show(values[1])]));
  };

  add("Nombre", read.description, (value) => value);
  add("Monto", read.amount_minor, (value) => formatMoney(value, currency));
  add("Fecha", read.spent_on, (value) => nameDay(value));
  add("Categoría", read.category, (value) => CATEGORY_NAMES[value]);

  // The amounts of who paid follow the total: they are news only when the people change, or when it
  // was nobody else's change.
  const names = (list: z.infer<typeof people>) =>
    listNames(
      crowd,
      list.map(({ member_id }) => member_id),
    );
  const changed = (values: readonly [z.infer<typeof people>, z.infer<typeof people>]) =>
    names(values[0]) !== names(values[1]);
  if (read.payers && changed(read.payers)) add("Pagó", read.payers, names);
  else if (read.payers && !read.amount_minor) details.push("Cambió cuánto pagó cada quien");

  add("División", read.split_method, (value) => SPLIT_NAMES[value]);
  if (read.split && changed(read.split)) add("Entre", read.split, names);
  else if (read.split && !read.split_method) details.push("Cambió cuánto le toca a cada quien");
  // Going to or from this way to split already says it.
  if (read.items && !read.split_method) details.push("Cambió los artículos o quién los pidió");
  for (const kind of read.extras && !read.split_method ? EXTRA_KINDS : []) {
    const [before = 0, after = 0] = read.extras?.map((extras) => extras?.[kind]) ?? [];
    if (before !== after) {
      add(EXTRA_NAMES[kind], [before, after], (value) => formatMoney(value, currency));
    }
  }

  const addThing = (
    what: string,
    [before, after]: readonly [string | null, string | null],
    article: "una" | "la",
  ) =>
    details.push(
      after === null
        ? `Quitó la ${what}`
        : before === null
          ? `Agregó ${article} ${what}`
          : `Cambió la ${what}`,
    );
  if (read.notes) addThing("nota", read.notes, "una");
  if (read.receipt_path) addThing("foto del ticket", read.receipt_path, "la");
  return { topic: "edited", title: `«${read.title}»`, details };
}

/**
 * One line of the history, e.g. "Cambiaste «Tacos»" and "Monto: $300.00 → $350.00". An action this
 * version does not know yet is still told, without details.
 */
export function describeActivity(
  { action, actorId, entityId, changes }: ActivityEntry,
  crowd: Crowd,
  currency: string,
): ActivityText {
  const isMe = actorId === crowd.me;
  const actor = actorId === null ? "Ya Quedamos" : nameOf(crowd, actorId);
  const say = (you: string, they: string, rest: string) =>
    isMe ? `${you} ${rest}` : `${actor} ${they} ${rest}`;
  const other = nameOf(crowd, entityId);
  // "Ana te hizo admin", "Hiciste admin a Luis".
  const aimed = (you: string, they: string, rest = "") => {
    const tail = rest ? ` ${rest}` : "";
    if (entityId === crowd.me && !isMe) return `${actor} te ${they}${tail}`;
    return `${isMe ? you : `${actor} ${they}`}${tail} a ${isMe && entityId === crowd.me ? "ti" : other}`;
  };

  switch (action) {
    case "plan.created":
      return { topic: "plan", title: say("Creaste", "creó", "el Plan"), details: [] };
    case "plan.updated": {
      const { name, emoji, currency: money } = planChanges.parse(changes);
      return {
        topic: "plan",
        title: say("Cambiaste", "cambió", "el Plan"),
        details: [
          ...(name ? [fromTo("Nombre", name)] : []),
          ...(emoji ? [fromTo("Emoji", emoji)] : []),
          ...(money ? [fromTo("Moneda", [currencyName(money[0]), currencyName(money[1])])] : []),
        ],
      };
    }
    case "plan.archived":
      return { topic: "plan", title: say("Archivaste", "archivó", "el Plan"), details: [] };
    case "plan.reopened":
      return { topic: "plan", title: say("Reabriste", "reabrió", "el Plan"), details: [] };
    case "plan.trashed":
      return { topic: "plan", title: say("Eliminaste", "eliminó", "el Plan"), details: [] };
    case "plan.restored":
      return { topic: "plan", title: say("Recuperaste", "recuperó", "el Plan"), details: [] };

    case "member.added":
      return {
        topic: "member",
        title: say("Agregaste", "agregó", `a ${z.object({ name: text }).parse(changes).name}`),
        details: ["Sin cuenta"],
      };
    case "member.renamed":
      return {
        topic: "member",
        title: say("Cambiaste", "cambió", "un nombre"),
        details: [fromTo("Nombre", z.object({ name: pair(text) }).parse(changes).name)],
      };
    case "member.role_changed": {
      const { role, inherited } = z
        .object({ role: z.enum(["admin", "member"]), inherited: z.optional(z.boolean()) })
        .parse(changes);
      if (inherited) {
        return {
          topic: "member",
          title: isMe ? "Quedaste como admin" : `${actor} quedó como admin`,
          details: ["La persona que era admin eliminó su cuenta"],
        };
      }
      if (role === "admin") {
        return { topic: "member", title: aimed("Hiciste", "hizo", "admin"), details: [] };
      }
      const title =
        isMe && entityId === crowd.me
          ? "Dejaste de ser admin"
          : aimed("Le quitaste", entityId === crowd.me ? "quitó" : "le quitó", "el rol de admin");
      return { topic: "member", title, details: [] };
    }
    case "member.removed":
      return { topic: "member", title: aimed("Sacaste", "sacó", "del Plan"), details: [] };
    case "member.left":
      return { topic: "member", title: say("Saliste", "salió", "del Plan"), details: [] };
    case "member.deleted":
      return { topic: "member", title: "Alguien eliminó su cuenta", details: [] };
    case "member.joined": {
      // Who came in invited did it by themselves: the admin had already chosen them.
      const { claimed, invited_by } = z
        .object({ claimed: z.optional(text), invited_by: z.optional(text) })
        .parse(changes);
      const how = isMe ? "Con tu visto bueno" : `Con el visto bueno de ${actor}`;
      return {
        topic: "member",
        title: entityId === crowd.me ? "Entraste al Plan" : `${other} entró al Plan`,
        details: [
          invited_by ? `Por invitación de ${invited_by}` : how,
          ...(claimed ? [`Tomó el lugar de ${claimed}`] : []),
        ],
      };
    }

    case "invite.created": {
      const { days, name, max_people } = inviteFacts.parse(changes);
      return {
        topic: "invite",
        title: say("Creaste", "creó", nameLink(name)),
        details: [
          days === 1 ? "Dura 1 día" : `Dura ${days} días`,
          ...(max_people ? [`Para ${countPeople(max_people)}`] : []),
        ],
      };
    }
    case "invite.revoked": {
      const { name } = z.object({ name: z.optional(text) }).parse(changes);
      return { topic: "invite", title: say("Cancelaste", "canceló", nameLink(name)), details: [] };
    }

    case "person.invited":
    case "person.uninvited": {
      const { name, claimed } = z.object({ name: text, claimed: z.optional(text) }).parse(changes);
      return {
        topic: "invite",
        title:
          action === "person.invited"
            ? say("Invitaste", "invitó", `a ${name}`)
            : say("Cancelaste", "canceló", `la invitación de ${name}`),
        details: claimed ? [`Para tomar el lugar de ${claimed}`] : [],
      };
    }

    case "expense.created":
    case "expense.deleted":
    case "expense.restored": {
      const { description, amount_minor } = expenseFacts.parse(changes);
      const verbs = {
        "expense.created": ["added", "Agregaste", "agregó"],
        "expense.deleted": ["deleted", "Eliminaste", "eliminó"],
        "expense.restored": ["back", "Restauraste", "restauró"],
      } as const;
      const [topic, you, they] = verbs[action];
      return {
        topic,
        title: say(you, they, `«${description}»`),
        details: [formatMoney(amount_minor, currency)],
      };
    }
    case "expense.updated": {
      const { topic, title, details } = describeExpenseChanges(changes, crowd, currency);
      return { topic, title: say("Cambiaste", "cambió", title), details };
    }

    case "settlement.created":
    case "settlement.confirmed":
    case "settlement.rejected":
    case "settlement.cancelled": {
      const { from, to, amount_minor } = settlementFacts.parse(changes);
      const verbs = {
        "settlement.created": ["Registraste", "registró"],
        "settlement.confirmed": ["Confirmaste", "confirmó"],
        "settlement.rejected": ["No confirmaste", "no confirmó"],
        "settlement.cancelled": ["Cancelaste", "canceló"],
      } as const;
      const [you, they] = verbs[action];
      return {
        topic: "payment",
        title: say(you, they, "un pago"),
        details: [
          `${describePayment(crowd, { fromId: from, toId: to })} · ${formatMoney(amount_minor, currency)}`,
        ],
      };
    }
    case "recurring.created":
    case "recurring.updated":
    case "recurring.paused":
    case "recurring.resumed":
    case "recurring.deleted": {
      const { description, amount_minor, frequency } = recurringFacts.parse(changes);
      const titles = {
        "recurring.created": say("Hiciste", "hizo", `que «${description}» se repita`),
        "recurring.updated": say("Cambiaste", "cambió", `el gasto recurrente «${description}»`),
        "recurring.paused": say("Pausaste", "pausó", `el gasto recurrente «${description}»`),
        "recurring.resumed": say("Reanudaste", "reanudó", `el gasto recurrente «${description}»`),
        "recurring.deleted": say("Eliminaste", "eliminó", `el gasto recurrente «${description}»`),
      } as const;
      const details = [
        ...(frequency ? [FREQUENCY_NAMES[frequency]] : []),
        ...(amount_minor === undefined ? [] : [formatMoney(amount_minor, currency)]),
      ];
      return {
        topic: action === "recurring.deleted" ? "deleted" : "repeats",
        title: titles[action],
        details:
          action === "recurring.deleted" ? ["Los gastos que ya se anotaron se quedan"] : details,
      };
    }
    // The daily task: nobody in particular did these.
    case "recurring.ran": {
      const { description, amount_minor, frequency } = recurringFacts.parse(changes);
      return {
        topic: "added",
        title: `«${description}» se anotó solo`,
        details: [
          ...(amount_minor === undefined ? [] : [formatMoney(amount_minor, currency)]),
          ...(frequency ? [`Se repite ${FREQUENCY_NAMES[frequency].toLowerCase()}`] : []),
        ],
      };
    }
    case "recurring.stopped": {
      const { description, reason = "" } = recurringFacts.parse(changes);
      return {
        topic: "repeats",
        title: `«${description}» se pausó solo`,
        details: [
          STOPPED_BECAUSE[reason] ?? "No se pudo anotar. Revísalo en los ajustes y reanúdalo",
        ],
      };
    }

    default:
      return { topic: "plan", title: say("Hiciste", "hizo", "un cambio"), details: [] };
  }
}
