import type { Query } from "@/lib/data/query-cache";
import { countUnread, loadNotices, type Notice } from "@/lib/notifications/notifications";
import { createClient } from "@/lib/supabase/client";

export const noticesQuery: Query<Notice[]> = {
  key: "notices",
  load: () => loadNotices(createClient()),
};

export const unreadQuery: Query<number> = {
  key: "notices:unread",
  load: () => countUnread(createClient()),
};
