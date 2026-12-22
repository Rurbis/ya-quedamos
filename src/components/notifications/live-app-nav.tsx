"use client";

import { useQuery } from "@/components/data/use-query";
import { AppNav } from "@/components/shell/app-nav";
import { unreadQuery } from "./notice-queries";

/** The main navigation with how many notices wait in Avisos. Without a session it shows none. */
export function LiveAppNav() {
  const { data: unread } = useQuery(unreadQuery);
  return <AppNav unread={unread} />;
}
