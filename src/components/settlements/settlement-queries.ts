import type { Query } from "@/lib/data/query-cache";
import {
  loadAccount,
  loadSettlements,
  type Account,
  type SettlementList,
} from "@/lib/settlements/settlements";
import { createClient } from "@/lib/supabase/client";

/** The payments that were answered, up to a limit that grows with "Ver más". */
export const settlementsQuery = (planId: string, limit: number): Query<SettlementList> => ({
  key: `settlements:${planId}:${limit}`,
  load: () => loadSettlements(createClient(), planId, limit),
});

/** Where the balance of a member comes from. */
export const accountQuery = (planId: string, memberId: string, limit: number): Query<Account> => ({
  key: `account:${planId}:${memberId}:${limit}`,
  load: () => loadAccount(createClient(), planId, memberId, limit),
});
