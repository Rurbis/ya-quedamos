"use client";

import { useEffect } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { queryCache } from "@/lib/data/query-cache";
import { createClient } from "@/lib/supabase/client";

/**
 * Listens for the person's new notices while the app is open (Supabase Realtime, which only sends them the
 * rows the database lets them read). Each one asks again for what is on the screen: the bell, and the Plan
 * if it is open, which is likely what changed.
 * Source: https://supabase.com/docs/guides/realtime/postgres-changes
 */
export function LiveNotices() {
  const { account } = useAccount();

  useEffect(() => {
    const client = createClient();
    const channel = client
      .channel(`notices:${account.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${account.id}`,
        },
        () => void queryCache.refresh(),
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [account.id]);

  return null;
}
