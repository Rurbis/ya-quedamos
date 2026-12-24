"use client";

import { useEffect } from "react";
import { useAccount } from "@/components/auth/account-provider";
import { queryCache } from "@/lib/data/query-cache";
import { listenForChanges } from "@/lib/live/live-changes";
import { createClient } from "@/lib/supabase/client";

/** Keeps what is on the screen up to date while the app is open: Plans, expenses, payments and notices. */
export function LiveChanges() {
  const { account } = useAccount();

  useEffect(
    () => listenForChanges(createClient(), account.id, () => void queryCache.refresh()),
    [account.id],
  );

  return null;
}
