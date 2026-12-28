"use client";

import { useQuery } from "@/components/data/use-query";
import { friendRequestsQuery } from "@/components/friends/friend-queries";
import { AppNav } from "./app-nav";

/** The main navigation with how many friend requests wait for an answer. Without a session, none. */
export function LiveAppNav() {
  const { data } = useQuery(friendRequestsQuery);
  return <AppNav requests={data?.received.length} />;
}
