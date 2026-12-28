import type { SupabaseClient } from "@supabase/supabase-js";
import * as z from "zod/mini";
import { toDay } from "@/lib/dates/format-date";
import { CATEGORY_IDS } from "@/lib/expenses/categories";
import { answer } from "@/lib/supabase/answer";
import { sendPushesSoon } from "@/lib/push/send-soon";
import { everyPage } from "@/lib/supabase/every-page";
import type { Database } from "@/lib/supabase/database.types";

/*
 * Payments between members. The app never moves money: somebody writes down a payment and whoever received
 * it says whether it arrived (SPEC-balances §3). All of these throw the library's error: describeError()
 * puts it into words.
 */

type Client = SupabaseClient<Database>;

export const settlementSchema = z.pipe(
  z.object({
    id: z.string(),
    from_member_id: z.string(),
    to_member_id: z.string(),
    amount_minor: z.int(),
    // The cancelled ones are only in the history: nothing here asks for them.
    status: z.enum(["pending", "confirmed", "rejected"]),
    created_by_member_id: z.string(),
    decided_by_member_id: z.nullable(z.string()),
    created_at: z.string(),
  }),
  z.transform((row) => ({
    id: row.id,
    /** Who paid, and who received it. */
    fromId: row.from_member_id,
    toId: row.to_member_id,
    amountMinor: row.amount_minor,
    /** Only the confirmed ones change the balances. */
    status: row.status,
    authorId: row.created_by_member_id,
    /** Who said whether it arrived. */
    deciderId: row.decided_by_member_id,
    createdAt: row.created_at,
  })),
);

export type Settlement = z.infer<typeof settlementSchema>;

export type SettlementList = { settlements: Settlement[]; hasMore: boolean };

/** The latest payments that were answered. Those that wait for an answer come with the Plan. */
export async function loadSettlements(
  client: Client,
  planId: string,
  limit: number,
): Promise<SettlementList> {
  const rows = await answer(
    client
      .from("settlements")
      .select(
        "id, from_member_id, to_member_id, amount_minor, status, created_by_member_id, " +
          "decided_by_member_id, created_at",
      )
      .eq("plan_id", planId)
      .in("status", ["confirmed", "rejected"])
      .order("created_at", { ascending: false })
      .order("id")
      .limit(limit + 1),
  );
  const settlements = z.array(settlementSchema).parse(rows);
  return { settlements: settlements.slice(0, limit), hasMore: settlements.length > limit };
}

/**
 * Every payment that counts, waits for an answer or was not confirmed, the oldest first: for the files.
 * The cancelled ones never happened.
 */
export const loadAllSettlements = (client: Client, planId: string): Promise<Settlement[]> =>
  everyPage(async (from, to) =>
    z.array(settlementSchema).parse(
      await answer(
        client
          .from("settlements")
          .select(
            "id, from_member_id, to_member_id, amount_minor, status, created_by_member_id, " +
              "decided_by_member_id, created_at",
          )
          .eq("plan_id", planId)
          .in("status", ["pending", "confirmed", "rejected"])
          .order("created_at")
          .order("id")
          .range(from, to),
      ),
    ),
  );

const accountLineSchema = z.pipe(
  z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("expense"),
      id: z.string(),
      happened_on: z.string(),
      happened_at: z.string(),
      description: z.string(),
      category: z.enum(CATEGORY_IDS),
      paid_minor: z.int(),
      part_minor: z.int(),
      net_minor: z.int(),
    }),
    z.object({
      kind: z.literal("settlement"),
      id: z.string(),
      happened_at: z.string(),
      other_member_id: z.string(),
      net_minor: z.int(),
    }),
  ]),
  z.transform((row) =>
    row.kind === "expense"
      ? {
          kind: row.kind,
          id: row.id,
          day: row.happened_on,
          at: row.happened_at,
          description: row.description,
          category: row.category,
          paidMinor: row.paid_minor,
          partMinor: row.part_minor,
          netMinor: row.net_minor,
        }
      : {
          kind: row.kind,
          id: row.id,
          day: toDay(new Date(row.happened_at)),
          at: row.happened_at,
          /** The other side of the payment. */
          otherId: row.other_member_id,
          netMinor: row.net_minor,
        },
  ),
);

/** Something that changed the balance of a person. Positive: in their favor. */
export type AccountLine = z.infer<typeof accountLineSchema>;

export type Account = { lines: AccountLine[]; hasMore: boolean };

/** Where the balance of a member comes from, the latest first. */
export async function loadAccount(
  client: Client,
  planId: string,
  memberId: string,
  limit: number,
): Promise<Account> {
  const rows = await answer(
    client.rpc("member_account", { plan_id: planId, member_id: memberId, max_lines: limit + 1 }),
  );
  const lines = z.array(accountLineSchema).parse(rows);
  return { lines: lines.slice(0, limit), hasMore: lines.length > limit };
}

// ── Changes ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Returns whether it counts already: it does when whoever writes it down is who would have to confirm it.
 * The caller chooses the id: sending the same one again does not repeat the payment.
 */
export async function recordSettlement(
  client: Client,
  planId: string,
  { id, fromId, toId, amountMinor }: Pick<Settlement, "id" | "fromId" | "toId" | "amountMinor">,
): Promise<boolean> {
  const status = await answer(
    client.rpc("record_settlement", {
      plan_id: planId,
      settlement_id: id,
      from_member_id: fromId,
      to_member_id: toId,
      amount_minor: amountMinor,
    }),
  );
  sendPushesSoon(client);
  return status === "confirmed";
}

/** Says whether a payment arrived. */
export async function answerSettlement(
  client: Client,
  planId: string,
  settlementId: string,
  arrived: boolean,
) {
  await answer(
    client.rpc("answer_settlement", { plan_id: planId, settlement_id: settlementId, arrived }),
  );
  sendPushesSoon(client);
}

export async function cancelSettlement(client: Client, planId: string, settlementId: string) {
  await answer(client.rpc("cancel_settlement", { plan_id: planId, settlement_id: settlementId }));
}
